
import {connect, useDispatch } from 'react-redux';
import { Link, withRouter } from 'react-router-dom';

import { logout } from '../../../store/actions/AuthActions';
import { isAuthenticated } from '../../../store/selectors/AuthSelectors';
import React,{useEffect} from 'react'
import { useHistory } from 'react-router-dom';
import axios from 'axios';
import { toast, ToastContainer} from 'react-toastify';
  import "react-toastify/dist/ReactToastify.css";
function LogoutPage(props){
    const dispatch = useDispatch();
    const history=useHistory();
    
    
    useEffect(()=>{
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
        logoutHandler();
        },[])
    return(
        <>
           <ToastContainer  />
           Log Out 
        </>
    )
} 
const mapStateToProps = (state) => {
    return {
        isAuthenticated: isAuthenticated(state),
    };
};

export default withRouter(connect(mapStateToProps)(LogoutPage));