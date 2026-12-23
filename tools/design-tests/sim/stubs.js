const noop=async()=>({});
export const App={addListener:(n,f)=>{if(n==='backButton')window.__nativeBack=f;return Promise.resolve({remove(){}})},exitApp:()=>{window.__exited=true},getInfo:noop};
export const SplashScreen={hide:noop};
export const Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',isPluginAvailable:()=>false};
export const registerPlugin=()=>new Proxy({},{get:()=>noop});
export const BiometricAuth={checkBiometry:async()=>({isAvailable:!!window.__bioOK,strongBiometryIsAvailable:!!window.__bioOK}),authenticate:noop};
export const AndroidBiometryStrength={weak:0};
export const Preferences={get:async()=>({value:null}),set:noop,remove:noop};
export const Network={getStatus:async()=>({connected:true}),addListener:async()=>({remove(){}})};
export const StatusBar={setOverlaysWebView:noop,setBackgroundColor:noop,setStyle:noop};
export const Style={Dark:'DARK'};
export const Filesystem={};export const Directory={};export const Share={share:noop};

export const LocalNotifications={checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),createChannel:noop,getPending:async()=>({notifications:window.__pending||[]}),cancel:async(o)=>{window.__cancelled=o},schedule:async(o)=>{window.__scheduled=o.notifications;window.__pending=o.notifications},addListener:()=>({remove(){}})};
export const PushNotifications={_l:{},checkPermissions:async()=>({receive:window.__pushPerm||'prompt'}),requestPermissions:async()=>{window.__pushAsked=(window.__pushAsked||0)+1;window.__pushPerm=window.__pushAnswer||'granted';return {receive:window.__pushPerm};},createChannel:async c=>{window.__pushChannel=c;},addListener:async(n,f)=>{PushNotifications._l[n]=f;return {remove(){}};},register:async()=>{setTimeout(()=>PushNotifications._l.registration&&PushNotifications._l.registration({value:'tok_'+'x'.repeat(40)}),50);}};
export const Clipboard={read:async()=>({type:'text/plain',value:window.__clip||''})};
