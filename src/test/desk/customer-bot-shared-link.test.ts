import { describe, expect, it } from "vitest";
import workflow from "../../../imports/desk/n8n/actes-whatsapp-bot-v35--0XTNcO8mFT8cXsEB.json";
const code = workflow.nodes.find((node) => node.name === "State Machine")?.parameters.jsCode;
if (!code) throw new Error("Missing State Machine");
describe("WhatsApp shared customer link and header", () => {
  it("uses the authenticated link for the current WhatsApp number behind the app button", async () => {
    const block = code.slice(code.indexOf("// ACTES_WHATSAPP_ENTRY:"), code.indexOf("// ACTES_WHATSAPP_ENTRY_END"));
    const get = new Function("request", `return (async function () {
      var text='0', step='welcome_services', ACTES_SUP_ONLY=false, wa_payload={}, __needHuman=false;
      var ACTES_APP_LINK='https://actes.app/customer', SUP_TICKET_SECRET='test-key', phone='967700000000';
      ${block}; return ACTES_APP_LINK;
    }).call({helpers:{httpRequest:request}});`);
    let requestedPhone = "";
    const url = await get(async (request: { body: { phone: string }; url: string; headers: Record<string, string> }) => {
      requestedPhone = request.body.phone;
      expect(request.url).toBe("https://actes.app/api/public/customer-link");
      expect(request.headers["x-bot-secret"]).toBe("test-key");
      return { url: "https://actes.app/customer?t=verified-entry" };
    });
    expect(requestedPhone).toBe("967700000000");
    expect(url).toBe("https://actes.app/customer?t=verified-entry");
    expect(await get(async () => ({ url: "https://other.example/customer?t=wrong" }))).toBe("https://actes.app/customer");
    expect(await get(async () => { throw new Error("offline"); })).toBe("https://actes.app/customer");
  });
  it("ignores previously cached signed links and sends one shared URL", () => {
    const block = code.slice(code.indexOf("// ACTES_APP_LINK:"), code.indexOf("var EMP_PHONE"));
    const oldCache = { actes_app_links: { "967773590979": { u: "https://actes.app/customer?t=old" } } };
    const get = new Function("__BOT_ORIGIN", "$getWorkflowStaticData", `${block}; return ACTES_APP_LINK;`);
    expect(get("https://actes.app", () => oldCache)).toBe("https://actes.app/customer");
    expect(get("https://new.example", () => oldCache)).toBe("https://new.example/customer");
  });
  it("uses the versioned uploaded header for welcome and other messages, not the old direct image", () => {
    const block = code.slice(code.indexOf("var ACTES_HDR ="), code.indexOf("var MENU_IMAGE_URL"));
    const get = new Function("__BOT_ORIGIN", "$getWorkflowStaticData", `${block}; return { ACTES_HDR, WELCOME_IMAGE_URL, OTHER_MESSAGES_IMAGE_URL };`);
    const result = get("https://actes.app", () => ({ actesCatalog: { HEADER_IMAGE_URL: "https://actes.app/123.jpg" } }));
    expect(result.ACTES_HDR).toBe("https://actes.app/api/public/header-image?v=1798065649402&header=1798065649402");
    expect(result.WELCOME_IMAGE_URL).toBe(result.ACTES_HDR);
    expect(result.OTHER_MESSAGES_IMAGE_URL).toBe(result.ACTES_HDR);
  });
  it("keeps only quote and support reply buttons in welcome", () => {
    const ui = code.slice(code.indexOf("function uiForStepBase(st)"), code.indexOf("function uiForStep(st)"));
    const get = new Function("ACTES_SUP_ONLY", `function isEn(){ return false; } ${ui}; return uiForStepBase('welcome_services');`);
    expect(get(false).buttons).toEqual([
      { id: "quote_start", title: "طلب عرض سعر" },
      { id: "aftersales_support", title: "الدعم الفني" },
    ]);
  });
  it("keeps the raw URL out of the welcome message", () => {
    const welcome = code.slice(code.indexOf("var WELCOME_SERVICES_AR"), code.indexOf("// ACTES_APP_LINK:"));
    const get = new Function("SEP", `${welcome}; return goWelcome();`);
    expect(get("—")).toContain("يرجى اختيار الخدمة");
    expect(get("—")).not.toMatch(/https?:|\/customer|\?t=/);
  });
  it("automatically adds a header-free URL button after welcome without changing it", () => {
    const helper = code.slice(code.indexOf("// ACTES_APP_BUTTON:"), code.indexOf("// ACTES_APP_BUTTON_END"));
    const final = code.slice(code.indexOf("// ACTES_APP_BUTTON_FINAL:"), code.indexOf("// ACTES_APP_BUTTON_FINAL_END"));
    const get = new Function("step", "ACTES_SUP_ONLY", "__needHuman", "ACTES_APP_LINK", `${helper};
      var text='0', phone='967700000000', response='welcome', wa_payload={type:'interactive'}, followup_payload=null, has_followup=false;
      ${final}; return {wa_payload, response, step, followup_payload, has_followup};`);
    const result = get("welcome_services", false, false, "https://actes.app/customer");
    expect(result.wa_payload).toEqual({ type: "interactive" });
    expect(result.response).toBe("welcome");
    expect(result.step).toBe("welcome_services");
    expect(result.has_followup).toBe(true);
    expect(result.followup_payload).toMatchObject({
      to: "967700000000", type: "interactive",
      interactive: { type: "cta_url", action: { name: "cta_url", parameters: { display_text: "تطبيق أكتس", url: "https://actes.app/customer" } } },
    });
    expect(result.followup_payload.interactive).not.toHaveProperty("header");
    expect(result.followup_payload.interactive.body.text).not.toContain("https://");
    expect(get("cq_step", false, false, "https://actes.app/customer").has_followup).toBe(false);
    expect(get("welcome_services", true, false, "https://actes.app/customer").has_followup).toBe(false);
    expect(get("welcome_services", false, true, "https://actes.app/customer").has_followup).toBe(false);
    expect(get("welcome_services", false, false, "https://new.example/customer").followup_payload.interactive.action.parameters.url).toBe("https://new.example/customer");
  });
  it("sends the automatic follow-up only after the welcome reply finishes", () => {
    const connections = workflow.connections as Record<string, { main: Array<Array<{ node: string }>> }>;
    expect(connections["Send Reply"]?.main[0]).toContainEqual(expect.objectContaining({ node: "Has Followup?" }));
    expect(connections["Has Followup?"]?.main[0]).toEqual([expect.objectContaining({ node: "Is ACTES App Followup?" })]);
    expect(connections["Is ACTES App Followup?"]?.main[0]).toEqual([expect.objectContaining({ node: "Wait Before ACTES App Button" })]);
    expect(connections["Is ACTES App Followup?"]?.main[1]).toEqual([expect.objectContaining({ node: "Send Followup Ask" })]);
    expect(connections["Wait Before ACTES App Button"]?.main[0]).toEqual([expect.objectContaining({ node: "Send Followup Ask" })]);
    const wait = workflow.nodes.find((node) => node.name === "Wait Before ACTES App Button");
    expect(wait?.parameters).toMatchObject({ resume: "timeInterval", amount: 3, unit: "seconds" });
    const send = workflow.nodes.find((node) => node.name === "Send Followup Ask");
    expect(send?.parameters.jsonBody).toContain("followup_payload");
  });
  it("delays only the automatic ACTES app button, not other follow-ups", () => {
    const check = workflow.nodes.find((node) => node.name === "Is ACTES App Followup?");
    const expression = check?.parameters.conditions?.conditions?.[0]?.leftValue;
    if (!expression) throw new Error("Missing app follow-up condition");
    const evaluate = new Function("$", `return ${expression.slice(3, -2)};`);
    const state = (type: string, display_text: string) => () => ({ first: () => ({ json: {
      followup_payload: { interactive: { type, action: { parameters: { display_text } } } },
    } }) });
    expect(evaluate(state("cta_url", "تطبيق أكتس"))).toBe(true);
    expect(evaluate(state("button", "تطبيق أكتس"))).toBe(false);
    expect(evaluate(state("cta_url", "تحميل"))).toBe(false);
    expect(evaluate(() => ({ first: () => ({ json: {} }) }))).toBe(false);
  });
  it("keeps older welcome app buttons usable without a header or changing the step", () => {
    const helper = code.slice(code.indexOf("// ACTES_APP_BUTTON:"), code.indexOf("// ACTES_APP_BUTTON_END"));
    const final = code.slice(code.indexOf("// ACTES_APP_BUTTON_FINAL:"), code.indexOf("// ACTES_APP_BUTTON_FINAL_END"));
    const get = new Function("text", "ACTES_APP_LINK", `${helper};
      var phone='967700000000', ACTES_HDR='https://actes.app/api/public/header-image', step='welcome_services';
      var ACTES_SUP_ONLY=false, __needHuman=false;
      var response='existing', wa_payload={type:'text'}, pre_text='old',pre_payload={},has_pre_text=true,followup_payload={},has_followup=true;
      ${final}; return {wa_payload,step,pre_payload,has_pre_text,followup_payload,has_followup};`);
    const result = get("actes_app_open", "https://actes.app/customer");
    expect(result.wa_payload).toMatchObject({
      to: "967700000000", type: "interactive",
      interactive: { type: "cta_url", action: { name: "cta_url", parameters: { display_text: "تطبيق أكتس", url: "https://actes.app/customer" } } },
    });
    expect(result.wa_payload.interactive.body.text).not.toContain("https://");
    expect(result.wa_payload.interactive).not.toHaveProperty("header");
    expect(result.step).toBe("welcome_services");
    expect(result.pre_payload).toBeNull();
    expect(result.has_pre_text).toBe(false);
    expect(result.followup_payload).toBeNull();
    expect(result.has_followup).toBe(false);
    expect(get("quote_start", "https://actes.app/customer").wa_payload).toEqual({ type: "text" });
    expect(get("actes_app_open", "https://new.example/customer").wa_payload.interactive.action.parameters.url).toBe("https://new.example/customer");
  });
  it("does not route the app button into the quote API even in a saved quote session", () => {
    const start = code.indexOf('if (text !== "0" && text !== "actes_app_open"');
    const condition = code.slice(start + 3, code.indexOf(" {", start));
    const routesToQuote = new Function("text", "step", "__cqEntry", "__cqResume", `return ${condition};`);
    expect(routesToQuote("actes_app_open", "cq_step", false, true)).toBe(false);
    expect(routesToQuote("quote_start", "welcome_services", true, false)).toBe(true);
  });
});
