import React,{useState,useEffect} from 'react';
import {Link} from 'react-router-dom';
import axios from 'axios';
import logo from "../../../../images/person.jpg"
const CustomerReview = ()=>{
const [messages,setMessages]=useState([])
	const messageHandler=async()=>{
   const response=await axios.get("http://localhost:8000/dashboard/messages_list");
setMessages(response.data)
	}
	useEffect(()=>{
		messageHandler()
	},[])
	return(
		<>
			<div className="card">
				<div className="card-header border-0 pb-0">
					<h4 className="fs-20">User Messages</h4>
				</div>
			
				<div className="card-body pb-0">
				{
				  messages.length>0&&	messages.map((curEle)=>{
					return 	<div className="pb-3 border-bottom mb-3" key={curEle._id}>
						<div className="d-flex mb-3 flex-wrap align-items-end">
							<img className="rounded me-3" src={logo} width="40" alt="" />
							<div>
								<h6 className="fs-16 text-black font-w500 mb-0">{curEle.username}</h6>
								<span className="fs-14">{curEle.email}</span>
							</div>
							
						</div>
						{
							curEle.usermessages.length>0&& curEle.usermessages.map((cur)=>{
								return <p className="fs-14 mb-0">
						{cur.message}
						</p>
							})
						}
						
					</div>
				  })
				}
				
			
				</div>
				<div className="card-footer border-0 pt-0">
					<a href='http://localhost:3000/home' className="btn btn-primary btn-block" >Send Message</a>
				</div>
			</div>
		</>
	)
}
export default CustomerReview;