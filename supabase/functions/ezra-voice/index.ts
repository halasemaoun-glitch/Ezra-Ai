import { verifySupabaseUser } from "./auth.ts";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
function getPublicKey(): string | null {
 const direct=Deno.env.get("SUPABASE_PUBLISHABLE_KEY")??Deno.env.get("SUPABASE_ANON_KEY"); if(direct)return direct;
 try{const keys=JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")??"{}");if(typeof keys.default==="string")return keys.default;return Object.values(keys).find((v):v is string=>typeof v==="string")??null;}catch{return null;}
}
function json(body: unknown, status=200){return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});}
function toBase64(bytes: Uint8Array){let binary="";const chunk=0x8000;for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,i+chunk));return btoa(binary);}
async function fishAudio(text: string, key: string){
 const response=await fetch("https://api.fish.audio/v1/tts",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"audio/mpeg",model:"s2.1-pro-free"},body:JSON.stringify({text,reference_id:"f75427cc97aa49509cfaa1cdc5f771e6",format:"mp3"}),signal:AbortSignal.timeout(35000)});
 if(!response.ok){const errorText=await response.text().catch(()=> "");console.error("Fish Audio fallback failed",response.status,errorText.slice(0,250));throw new Error("Fish Audio returned "+response.status);}
 return new Uint8Array(await response.arrayBuffer());
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const auth=await verifySupabaseUser(req.headers.get("Authorization")??"",Deno.env.get("SUPABASE_URL"),getPublicKey());
 if(!auth.ok)return json({error:auth.error},auth.status);
 const body=await req.json().catch(()=>({}));
 const text=typeof body?.text==="string"?body.text.trim():"";
 if(!text||text.length>4000)return json({error:"Text must be between 1 and 4000 characters."},400);
 const elevenKey=Deno.env.get("ELEVENLABS_API_KEY");
 const fishKey=Deno.env.get("FISH_AUDIO_API_KEY");
 let elevenFailure="ElevenLabs unavailable";
 if(elevenKey){
  try{
   const response=await fetch("https://api.elevenlabs.io/v1/text-to-speech/C5BCOg2FIOoN94vFUnIs?output_format=mp3_44100_128",{method:"POST",headers:{"xi-api-key":elevenKey,"Content-Type":"application/json",Accept:"audio/mpeg"},body:JSON.stringify({text,model_id:"eleven_multilingual_v2",voice_settings:{stability:0.42,similarity_boost:0.78,style:0.28,use_speaker_boost:true}}),signal:AbortSignal.timeout(25000)});
   if(response.ok){const audio=new Uint8Array(await response.arrayBuffer());return json({audioBase64:toBase64(audio),mimeType:"audio/mpeg",provider:"elevenlabs"});}
   elevenFailure="ElevenLabs status "+response.status;const err=await response.text().catch(()=> "");console.warn("ElevenLabs failed; trying Fish Audio fallback",response.status,err.slice(0,250));
  }catch(error){elevenFailure=String(error);console.warn("ElevenLabs error; trying Fish Audio fallback",elevenFailure);}
 }else{elevenFailure="ELEVENLABS_API_KEY not configured";}
 if(fishKey){
  try{const audio=await fishAudio(text,fishKey);return json({audioBase64:toBase64(audio),mimeType:"audio/mpeg",provider:"fish-audio",fallbackFrom:"elevenlabs"});}
  catch(error){console.error("Fish Audio fallback error",String(error));return json({error:"Both voice services are temporarily unavailable. Please try again shortly.",providers:["elevenlabs","fish-audio"]},502);}
 }
 console.error("Fish Audio fallback key missing; ElevenLabs issue:",elevenFailure);
 return json({error:"Fish Audio fallback is not configured yet. Add FISH_AUDIO_API_KEY in Supabase Edge Function secrets."},503);
});