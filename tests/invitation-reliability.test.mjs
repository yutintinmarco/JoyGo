import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
const root=new URL("../",import.meta.url);
const member=fs.readFileSync(new URL("assets/js/trip-member-service.js",root),"utf8");
const html=fs.readFileSync(new URL("index.html",root),"utf8");
const user={uid:"recipient",email:"Recipient@Example.COM"};
const other={uid:"other",email:"other@example.com"};
const id="abc123XYZ";
const invitation=(inviteId=id,email="recipient@example.com",status="pending",role="member")=>({id:inviteId,data:()=>({inviteId,tripId:"trip",tripTitle:"Trip",emailLower:email,status,role}),exists:()=>true});
const snap=(docs,fromCache=false,hasPendingWrites=false)=>({docs,metadata:{fromCache,hasPendingWrites}});
const direct=(doc,fromCache=false,hasPendingWrites=false)=>({...doc,metadata:{fromCache,hasPendingWrites}});
function inbox(targetId="",identity=user){
  const events=[],listeners=[];
  const source=member.replace(/^import\s+[\s\S]*?\s+from\s+"[^"]+";\s*/gm,"").replace(/^export /gm,"");
  const subscribe=new Function("db","collection","query","where","doc","onSnapshot",source+"\nreturn subscribeMyPendingInvites;")(
    {},(_,name)=>name,(ref,filter)=>({ref,filter}),(...args)=>args,(_,name,id)=>({name,id}),
    (ref,options,next,error)=>{const l={ref,options,next,error,stopped:false};listeners.push(l);return()=>{l.stopped=true;};}
  );
  const stop=subscribe(identity,s=>events.push(s),{targetId});
  return {events,listeners,stop,get state(){return events.at(-1);}};
}
test("query uses normalized recipient email and listens for metadata-only changes",()=>{
  const x=inbox();assert.deepEqual(x.listeners[0].ref.filter,["emailLower","==","recipient@example.com"]);assert.equal(x.listeners[0].options.includeMetadataChanges,true);
});
test("cached empty does not confirm empty, metadata-only server event does",()=>{
  const x=inbox();x.listeners[0].next(snap([],true));assert.equal(x.state.status,"checking");assert.equal(x.state.serverConfirmed,false);
  x.listeners[0].next(snap([]));assert.equal(x.state.status,"ready");assert.equal(x.state.serverConfirmed,true);
});
test("cache-only invite and pending local writes never expose data",()=>{
  const x=inbox();x.listeners[0].next(snap([invitation()],true));assert.deepEqual(x.state.invites,[]);
  x.listeners[0].next(snap([invitation()],false,true));assert.deepEqual(x.state.invites,[]);
});
test("only matching, pending, assignable server invites appear",()=>{
  const x=inbox();x.listeners[0].next(snap([invitation(),invitation("wrong","other@example.com"),invitation("cancel","recipient@example.com","declined"),invitation("owner","recipient@example.com","pending","owner")]));
  assert.deepEqual(x.state.invites.map(v=>v.inviteId),[id]);
});
test("permission error is distinguishable from empty",()=>{
  const x=inbox();x.listeners[0].error({code:"permission-denied"});assert.equal(x.state.status,"permission-denied");assert.equal(x.state.serverConfirmed,false);
});
test("independent direct link survives list query failure",()=>{
  const x=inbox(id);assert.equal(x.listeners.length,2);assert.equal(x.listeners[1].ref.id,id);x.listeners[0].error({code:"permission-denied"});x.listeners[1].next(direct(invitation()));
  assert.equal(x.state.status,"permission-denied");assert.equal(x.state.targetStatus,"ready");assert.deepEqual(x.state.invites.map(v=>v.inviteId),[id]);
});
test("direct link never displays another recipient, cache, cancelled invite or absent document",()=>{
  const x=inbox(id,other);x.listeners[1].next(direct(invitation()));assert.equal(x.state.targetStatus,"unavailable");assert.deepEqual(x.state.invites,[]);
  const y=inbox(id);y.listeners[1].next(direct(invitation(),true));assert.equal(y.state.targetStatus,"checking");assert.deepEqual(y.state.invites,[]);
  y.listeners[1].next(direct(invitation(id,"recipient@example.com","accepted")));assert.equal(y.state.targetStatus,"unavailable");
  y.listeners[1].next({exists:()=>false,metadata:{fromCache:false,hasPendingWrites:false}});assert.equal(y.state.targetStatus,"unavailable");
});
test("direct result de-duplicates inbox and overrides a stale pending row after acceptance",()=>{
  const x=inbox(id);x.listeners[0].next(snap([invitation()]));x.listeners[1].next(direct(invitation()));assert.equal(x.state.invites.length,1);
  x.listeners[1].next(direct(invitation(id,"recipient@example.com","accepted")));assert.equal(x.state.invites.length,0);
});
test("invalid direct identifier never creates a document listener",()=>{
  const x=inbox("a/private/path");assert.equal(x.listeners.length,1);assert.equal(x.state.targetStatus,"unavailable");
});
test("sign-out and unsubscribe prevent any data from reaching callbacks",()=>{
  const signedOut=inbox(id,null);assert.equal(signedOut.listeners.length,0);assert.equal(signedOut.state.status,"signed-out");
  const x=inbox(id);x.stop();const n=x.events.length;assert.ok(x.listeners.every(l=>l.stopped));x.listeners[0].next(snap([invitation()]));x.listeners[1].next(direct(invitation()));assert.equal(x.events.length,n);
});
function section(a,b){const p=html.indexOf(a),q=html.indexOf(b,p);assert.ok(p>=0&&q>p);return html.slice(p,q);}
function ui(){
  const elements=new Map();
  const document={getElementById:id=>{if(!elements.has(id))elements.set(id,{hidden:false,textContent:"",innerHTML:"",addEventListener(){}});return elements.get(id);}};
  const context=vm.createContext({document,window:{__appAuthUser:user,location:{href:"https://example.com/JoyGo/index.html?trip=test"}},URL,navigator:{onLine:true},tripLibraryCurrentUser:user,tripMyInviteOwner:user,tripMyInviteGeneration:0,tripMemberStopMyInvites:null,tripMyPendingInvites:[],tripMyInviteState:{status:"checking",serverConfirmed:false,targetStatus:"checking",invites:[]},appEntryTargetInviteId:id,appEntryAuthResolved:true,appEntryService:{deriveAppEntryState:()=>"workspace"},currentProfileAccess:null,tripLibraryCloudState:{},entryInviteRowsMarkup:rows=>JSON.stringify(rows),appEntryResumeLatchMatchesVisible:()=>false,appEntryTripSwitchHandoffKeepsWorkspace:()=>false,entryWorkspaceVisualReady:()=>true,appEntryOptimisticTripId:"",dataTripId:()=>"",appEntryForcedTripId:"",applyAppEntryState:s=>{context.next=s;},console});
  vm.runInContext(section("function renderEntryInvites(){","function entryWorkspaceVisualReady(service){")+section("async function refreshAppEntryState(){","async function refreshTripCreatorEntitlement(")+section("function tripInviteIdentityMatches(","function stopTripMemberPageSubscriptions(){")+section("function tripInviteShareUrl(","document.getElementById(\"trip-member-pending-list\")?.addEventListener"),context);
  return {context,elements,run:s=>vm.runInContext(s,context)};
}
test("entry keeps invite link and shows checking state, not false empty",async()=>{
  const x=ui();await x.run("refreshAppEntryState()");x.run("renderEntryInvites()");assert.equal(x.context.next,"lobby");assert.equal(x.context.appEntryTargetInviteId,id);assert.equal(x.elements.get("entry-invite-card").hidden,false);assert.equal(x.elements.get("entry-invite-count").textContent,"…");
});
test("target missing or permission denied stays visible with retry and dismiss",async()=>{
  const x=ui();x.context.tripMyInviteState={status:"permission-denied",serverConfirmed:false,targetStatus:"permission-denied",invites:[]};
  await x.run("refreshAppEntryState()");x.run("renderEntryInvites()");assert.equal(x.context.next,"lobby");assert.equal(x.context.appEntryTargetInviteId,id);assert.equal(x.elements.get("entry-invite-target-note").hidden,false);assert.match(x.elements.get("entry-invite-target-note").textContent,/Google/);assert.equal(x.elements.get("entry-invite-dismiss").hidden,false);
});
test("ordinary inbox renders an authoritative empty result and retains retry",()=>{
  const x=ui();x.context.appEntryTargetInviteId="";x.context.tripMyInviteState={status:"ready",serverConfirmed:true,invites:[],targetStatus:"none"};x.run("renderTripMemberInbox()");assert.equal(x.elements.get("trip-invite-inbox-card").hidden,false);assert.equal(x.elements.get("trip-invite-inbox-count").textContent,"0");assert.match(x.elements.get("trip-invite-inbox-status").textContent,/伺服器已確認/);
});
test("account switch cannot render previous recipient rows",()=>{
  const x=ui();x.context.tripMyPendingInvites=[{inviteId:id,tripTitle:"Private"}];x.context.window.__appAuthUser=other;x.run("renderEntryInvites();renderTripMemberInbox()");assert.equal(x.elements.get("entry-invite-card").hidden,true);assert.equal(x.elements.get("trip-invite-inbox-card").hidden,true);assert.equal(x.elements.get("entry-invite-list").innerHTML,"[]");
});
test("late dynamic import after account change does not start the old listener",async()=>{
  const x=ui();const deferred=[];let sessions=0;x.context.getTripMemberService=()=>new Promise(resolve=>deferred.push(resolve));const a=x.run("restartMyTripInviteSubscription(tripLibraryCurrentUser)");x.context.tripLibraryCurrentUser=other;x.context.window.__appAuthUser=other;const b=x.run("restartMyTripInviteSubscription(tripLibraryCurrentUser)");
  const service={subscribeMyPendingInvites(){sessions++;return()=>{};}};
  deferred[0](service);await a;deferred[1](service);await b;assert.equal(sessions,1);
});
test("retry and reconnect start fresh listeners; stale generation callbacks ignored",async()=>{
  const x=ui();const callbacks=[];let stopped=0;x.context.getTripMemberService=async()=>({subscribeMyPendingInvites(_user,cb){callbacks.push(cb);return()=>stopped++;}});
  await x.run("restartMyTripInviteSubscription(tripLibraryCurrentUser)");await x.run("retryMyTripInvites()");assert.equal(callbacks.length,2);assert.equal(stopped,1);
  callbacks[0]({status:"ready",invites:[{inviteId:"old"}],serverConfirmed:true});assert.equal(x.context.tripMyPendingInvites.length,0);
  callbacks[1]({status:"error",invites:[],serverConfirmed:false,targetStatus:"error"});await x.run("reconnectMyTripInvites()");assert.equal(callbacks.length,3);
});
test("owner invitation link removes unrelated trip and release params",()=>{
  const x=ui();assert.equal(x.run('tripInviteShareUrl("abc123XYZ")'),"https://example.com/JoyGo/?invite=abc123XYZ");
});
test("inline JavaScript parses and shell version agrees with manifest and worker",()=>{
  for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))assert.doesNotThrow(()=>new vm.Script(m[1]));
  const manifest=JSON.parse(fs.readFileSync(new URL("manifest.json",root),"utf8"));const sw=fs.readFileSync(new URL("sw.js",root),"utf8");assert.match(html,/const APP_VERSION = "8\.0\.16"/);assert.match(manifest.start_url,/release=8\.0\.16/);assert.match(sw,/const RELEASE_VERSION = "8\.0\.16"/);
});
