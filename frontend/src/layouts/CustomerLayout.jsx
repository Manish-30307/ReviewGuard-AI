import { useState } from "react";
import { Link,NavLink,Outlet,useNavigate } from "react-router-dom";
import { CircleUserRound,LogOut,Menu,MessageSquareText,Package,ShieldCheck,X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "../pages/Phase8.css";

export default function CustomerLayout(){
 const {user,logout}=useAuth();const navigate=useNavigate();const [menuOpen,setMenuOpen]=useState(false);
 async function signOut(){await logout();navigate("/login",{replace:true});}
 const links=[{to:"/customer",label:"Explore products",icon:Package,end:true},{to:"/customer/my-reviews",label:"My reviews",icon:MessageSquareText},{to:"/customer/profile",label:"My profile",icon:CircleUserRound}];
 return <div className="rg8-shell"><header className="rg8-topbar"><div className="rg8-topbar-inner"><Link to="/customer" className="rg8-brand"><span className="rg8-brand-mark"><ShieldCheck size={19}/></span><span><b>ReviewGuard</b><small>Customer intelligence</small></span></Link>
  <nav className="rg8-desktop-nav">{links.map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} className={({isActive})=>`rg8-nav-link ${isActive?"is-active":""}`}><Icon size={16}/>{label}</NavLink>)}</nav>
  <div className="rg8-user-tools"><span className="rg8-user-greeting">{user?.full_name||"Customer"}</span><button className="rg8-signout" onClick={signOut}><LogOut size={15}/><span>Sign out</span></button><button className="rg8-menu-toggle" onClick={()=>setMenuOpen(v=>!v)} aria-label={menuOpen?"Close menu":"Open menu"}>{menuOpen?<X size={20}/>:<Menu size={20}/>}</button></div>
 </div>{menuOpen&&<nav className="rg8-mobile-nav">{links.map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} onClick={()=>setMenuOpen(false)} className={({isActive})=>`rg8-nav-link ${isActive?"is-active":""}`}><Icon size={16}/>{label}</NavLink>)}<button onClick={signOut}><LogOut size={16}/> Sign out</button></nav>}</header><main className="rg8-main"><Outlet/></main><footer className="rg8-footer"><span>© {new Date().getFullYear()} ReviewGuard AI</span><span>Make confident decisions with customer feedback.</span></footer></div>;
}
