import React,{useState,useEffect} from "react";
import axios from "axios";
import { Link,useHistory } from "react-router-dom";
/// Scroll
import PerfectScrollbar from "react-perfect-scrollbar";
import { toast, ToastContainer} from 'react-toastify';
  import "react-toastify/dist/ReactToastify.css";
/// Image
import logo from "../../../images/person.jpg"
import avatar from "../../../images/avatar/1.jpg";

import { Dropdown } from "react-bootstrap";

const Header = ({ onNote }) => {
  const history=useHistory()
  const [username,setUsername]=useState('')
  const [email,setEmail]=useState('')

  const logoutHandler=async()=>{
    const response=await axios.get("http://localhost:8000/dashboard/logout",{
      withCredentials:true
  })
  if(response.data.message="logout success"){
      toast.success("Logout Successfully", {
  position: toast.POSITION.TOP_RIGHT
  });
      localStorage.clear();
      setTimeout(()=>{
  history.push("/login")
},500)
  }
  }
  useEffect(()=>{
    const secureHandler=async()=>{
      try {
        const response=await axios.get("http://localhost:8000/dashboard/secure",{
          withCredentials:true
        })
        if(response.status===200){
         setEmail(response.data.email)
         setUsername(response.data.username)   
        }else{
          history.push("/login")
        }
    }catch(err){
      history.push("/login")
      console.log(err);
    }
  }
    secureHandler()
  },[]);  
  return (
    <div className="header">
           <ToastContainer  />
      <div className="header-content">
        <nav className="navbar navbar-expand">
          <div className="collapse navbar-collapse justify-content-between">
            <div className="header-left">
				
				<div className="nav-item">
					<div className="input-group search-area">
						<input type="text" className="form-control" placeholder="Search Here" />
						<span className="input-group-text"><Link to={"#"}><i className="flaticon-381-search-2"></i></Link></span>
					</div>
				</div>
            </div>
            <ul className="navbar-nav header-right main-notification">
			 
			  
			  
			  
			  
			  
			 
			  
				<Dropdown as="li" className="nav-item dropdown header-profile">
					<Dropdown.Toggle variant="" as="a" className="nav-link i-false c-pointer">
						<div className="header-info me-3">
							<span className="fs-18 font-w500 text-end">{username}</span>
							<small className="text-end fs-14 font-w400">{email}</small>
						</div> 
						<img src={logo} width={20} alt="" />
					</Dropdown.Toggle>

					<Dropdown.Menu align="right" className="mt-3 dropdown-menu dropdown-menu-end">
					  <Link to="/app-profile" className="dropdown-item ai-icon">
						<svg
						  id="icon-user1" xmlns="http://www.w3.org/2000/svg" className="text-primary"
						  width={18} height={18} viewBox="0 0 24 24" fill="none"
						  stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
						>
						  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
						  <circle cx={12} cy={7} r={4} />
						</svg>
						<span className="ms-2">Profile </span>
					  </Link>
					  <Link to="/email-inbox" className="dropdown-item ai-icon">
						<svg
						  id="icon-inbox" xmlns="http://www.w3.org/2000/svg" className="text-success" width={18}
						  height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
						  strokeLinecap="round" strokeLinejoin="round"
						>
						  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
						  <polyline points="22,6 12,13 2,6" />
						</svg>
						<span className="ms-2">Inbox </span>
					  </Link>
					  <Link  className="dropdown-item ai-icon" onClick={logoutHandler}>
         
                <svg
                  id="icon-logout" xmlns="http://www.w3.org/2000/svg"
                  className="text-danger" width={18} height={18} viewBox="0 0 24 24" 
                  fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1={21} y1={12} x2={9} y2={12} />
                </svg>
                <span className="ms-2" >Logout </span>
            </Link>
					</Dropdown.Menu>
				</Dropdown> 
            </ul>
          </div>
        </nav>
      </div>
    </div>
  );
};

export default Header;
