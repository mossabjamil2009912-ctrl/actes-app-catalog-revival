import { afterEach, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { Blob as NodeBlob } from "node:buffer";
import { catalogBytes } from "@/lib/desk/customer-documents.server";
import { documentSnapshotSchema } from "@/lib/desk/customer-documents";
const library=vi.hoisted(()=>({load:vi.fn()}));
vi.mock("@/lib/desk/product-document-source.server",()=>({productDocumentLibrary:library.load}));
afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks();});
it("downloads three matching catalogs concurrently but merges them in panel/inverter/battery order",async()=>{
  vi.stubGlobal("Blob",NodeBlob);
  const docs=[{id:"panel",title:"Suntech 700-720W"},{id:"inverter",title:"Deye 14-20K Three Phase LP3"},{id:"battery",title:"Pylontech Fidus 16kWh"}]
    .map(doc=>({...doc,keywords:"",doc_type:"datasheet",media_type:"pdf",file_url:`https://app.test/${doc.id}.pdf`}));
  library.load.mockResolvedValue(docs);
  const buffers=await Promise.all([600,610,620].map(async width=>{const pdf=await PDFDocument.create();pdf.addPage([width,800]);return pdf.save();}));
  let active=0,peak=0;
  const releases:Array<()=>void>=[];
  vi.stubGlobal("fetch",vi.fn(async(input:string,init:RequestInit)=>{
    if(init.method==="HEAD") return new Response(null,{headers:{"content-length":"1000"}});
    active++;peak=Math.max(peak,active);
    await new Promise<void>(resolve=>{releases.push(resolve);if(releases.length===3) releases.forEach(release=>release());});
    active--;
    const index=docs.findIndex(doc=>doc.file_url===input);
    return new Response(buffers[index] as BodyInit);
  }));
  const snapshot=documentSnapshotSchema.parse({name:"Test",lines:[
    {key:"PV_SUNTECH_720",name:"ألواح سنتك 720 وات",specs:[],qty:1,price:100,unit:"حبة"},
    {key:"INV_DEYE_20K_3P",name:"إنفرتر دايا 20 كيلو 3 فاز",specs:[],qty:1,price:100,unit:"حبة"},
    {key:"BAT_FIDUS_16K",name:"بطارية بايلونتك 16 كيلو",specs:[],qty:1,price:100,unit:"حبة"},
  ]});
  const output=await PDFDocument.load(await catalogBytes(snapshot));
  expect(peak).toBe(3);
  expect(output.getPages().map(page=>page.getWidth())).toEqual([600,610,620]);
});