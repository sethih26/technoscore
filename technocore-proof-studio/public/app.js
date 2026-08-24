let identity=null, kit=null, exportMode="md";

const $ = id => document.getElementById(id);
async function post(path, payload={}) {
  const r = await fetch(path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
  const data = await r.json();
  if (!data.ok) throw new Error(data.error || "Request failed");
  return data;
}
function download(name, content, type="application/octet-stream") {
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);
}

$("generate").onclick=async()=>{
  try{
    identity=await post("/api/identity");
    $("did").textContent=identity.did;
    $("fingerprint").textContent=identity.fingerprint;
    $("identity").classList.remove("hidden");
    $("build").disabled=false;
    $("saveKey").onclick=()=>download("technocore-private-key.json",JSON.stringify(identity.privateKeyJwk,null,2),"application/json");
  }catch(e){alert(e.message)}
};

$("build").onclick=async()=>{
  if(!identity) return;
  try{
    kit=await post("/api/proof-kit",{
      privateKeyJwk:identity.privateKeyJwk,
      agentName:$("agentName").value,
      xHandle:$("xHandle").value,
      contributionType:$("type").value,
      guideUrl:$("url").value,
      contributionSummary:$("summary").value,
      baseUrl:$("base").value
    });
    const items=[
      ["DID profile",kit.profileUrl],["Contribution",kit.contributionNoteUrl],
      ["Join / signed lobby proof",kit.lobbyProofUrl],["Signed mailbox",kit.mailboxProofUrl],
      ["Private room (keep private)",kit.privateRoomProofUrl]
    ];
    $("links").innerHTML=items.map(([name,url])=>`<a href="${url}" target="_blank" rel="noreferrer"><strong>${name}</strong><br><small>${url}</small></a>`).join("");
    $("share").value=kit.share;
    $("export").value=kit.exportMarkdown;
    $("results").classList.remove("hidden");
  }catch(e){alert(e.message)}
};

$("copyShare").onclick=()=>navigator.clipboard.writeText($("share").value);
$("mdTab").onclick=()=>{exportMode="md";$("mdTab").classList.add("active");$("jsonTab").classList.remove("active");$("export").value=kit?.exportMarkdown||""};
$("jsonTab").onclick=()=>{exportMode="json";$("jsonTab").classList.add("active");$("mdTab").classList.remove("active");$("export").value=kit?.exportJson||""};
$("downloadExport").onclick=()=>download(exportMode==="md"?"technocore-proof.md":"technocore-proof.json",$("export").value,"text/plain");
