import { libraryAuth, libraryDb } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { collection, getDocs, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
const API="https://a5-digital-library-api.thanhnguyenxuan917.workers.dev";
const $=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll("[data-staff-tab]")];
tabs.forEach(button=>button.addEventListener("click",()=>{tabs.forEach(x=>x.classList.toggle("active",x===button));document.querySelectorAll("[data-staff-panel]").forEach(panel=>panel.hidden=panel.dataset.staffPanel!==button.dataset.staffTab);}));
$("staffSignOut").addEventListener("click",()=>signOut(libraryAuth).then(()=>location.href="../digital-library.html"));
let works=[];
function row(title,meta,status){const el=document.createElement("article");el.className="staff-list-item";const info=document.createElement("div");const strong=document.createElement("strong");strong.textContent=title||"Không có tiêu đề";const small=document.createElement("small");small.textContent=meta||"";info.append(strong,small);const badge=document.createElement("span");badge.className="staff-role";badge.textContent=status||"";el.append(info,badge);return el;}
function showEmpty(target,message){target.replaceChildren();const el=document.createElement("div");el.className="staff-empty";el.textContent=message;target.append(el);}
async function loadDashboard(profile){const role=String(profile.role||"").toLowerCase();const teacher=["teacher"].includes(role);const developer=["developer","admin"].includes(role);if(!teacher&&!developer){$("staffDenied").hidden=false;return;}
$("staffWorkspace").hidden=false;$("staffRole").textContent=developer?"DEVELOPER":"TEACHER";$("staffIdentity").textContent=profile.displayName||profile.email||"Staff";$("staffAccountsTab").hidden=!developer;
const [worksSnap,reportsSnap,logsSnap]=await Promise.all([getDocs(collection(libraryDb,"libraryItems")),getDocs(collection(libraryDb,"contentReports")),getDocs(query(collection(libraryDb,"moderationLogs"),orderBy("createdAt","desc"),limit(8))).catch(()=>({docs:[]}))]);
works=worksSnap.docs.map(d=>({id:d.id,...d.data()}));const reports=reportsSnap.docs.map(d=>({id:d.id,...d.data()}));const pending=reports.filter(x=>x.status==="pending");
$("staffWorksCount").textContent=works.length;$("staffReportsCount").textContent=pending.length;$("staffNotificationsCount").textContent="—";$("staffActivityCount").textContent=logsSnap.docs.length;
$("staffOverviewMessage").textContent="Đã tải "+works.length+" tác phẩm và "+reports.length+" báo cáo. Có "+pending.length+" báo cáo đang chờ xử lý.";
const renderWorks=list=>{const target=$("staffWorksList");target.replaceChildren();if(!list.length)return showEmpty(target,"Không tìm thấy tác phẩm.");list.forEach(x=>target.append(row(x.title,x.contentType||x.type||"Tác phẩm",x.status||"published")));};renderWorks(works);
$("staffWorksSearch").addEventListener("input",e=>{const term=e.target.value.trim().toLowerCase();renderWorks(works.filter(x=>String(x.title||"").toLowerCase().includes(term)));});
const reportTarget=$("staffReportsList");reportTarget.replaceChildren();if(!reports.length)showEmpty(reportTarget,"Chưa có báo cáo nào.");else reports.sort((a,b)=>(a.status==="pending"?-1:1)-(b.status==="pending"?-1:1)).forEach(x=>reportTarget.append(row(x.itemTitle,x.reason+" · "+(x.reporterName||"Người đọc"),x.status||"pending")));
const logTarget=$("staffOverviewMessage");if(logsSnap.docs.length){const wrap=document.createElement("div");wrap.className="staff-list";logsSnap.docs.forEach(d=>{const x=d.data();wrap.append(row(x.action||"Hoạt động quản trị",x.actorName||x.actorUid||"",x.status||"log"));});logTarget.replaceChildren(wrap);}
}
onAuthStateChanged(libraryAuth,async user=>{if(!user||!user.emailVerified){$("staffDenied").hidden=false;$("staffIdentity").textContent="Chưa đăng nhập";return;}try{const token=await user.getIdToken();const response=await fetch(API+"/api/v1/me",{headers:{authorization:"Bearer "+token,accept:"application/json"}});if(!response.ok)throw new Error("profile");const data=await response.json();if(!data.user)throw new Error("profile");await loadDashboard(data.user);}catch(error){console.error("Staff dashboard authorization/load:",error);$("staffDenied").hidden=false;$("staffIdentity").textContent="Không xác minh được";}});
