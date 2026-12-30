const API_URL=import.meta.env.VITE_API_URL||"http://localhost:5000/api";
let accessToken=null;
let refreshPromise=null;

export function setAccessToken(token){accessToken=token;}
async function refresh() {
  if(!refreshPromise){
    refreshPromise=(async()=>{
      const response=await fetch(`${API_URL}/auth/refresh`,{method:"POST",credentials:"include"});
      const body=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(body.message||"Session expired");
      setAccessToken(body.accessToken);
      return body.accessToken;
    })().finally(()=>{refreshPromise=null});
  }
  return refreshPromise;
}

export async function api(path,options={},retried=false) {
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(accessToken) headers.Authorization=`Bearer ${accessToken}`;
  const response=await fetch(`${API_URL}${path}`,{...options,headers,credentials:"include"});
  const body=await response.json().catch(()=>({success:false,message:"Unexpected response"}));
  if(response.status===401 && accessToken && !retried && path!=="/auth/login" && path!=="/auth/refresh"){
    await refresh();
    return api(path,options,true);
  }
  if(!response.ok) throw new Error(body.message||"Request failed");
  return body;
}
