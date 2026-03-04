import React,{ useState,useEffect} from 'react';
import axios from 'axios';
import logo from "../../../../images/person.jpg"
const RecentCustomer = () => {
	
    const [users,setUsers]=useState([])
	 
	const userHandler=async()=>{
const response=await axios.get("http://localhost:8000/dashboard/users_list")
setUsers(response.data)
	}
    useEffect(()=>{
		userHandler()
	},[])
 
	return(
		<>
			<div className="card">
				<div className="card-header border-0 pb-0">
					<h4 className="fs-20">Recent Customer or Users</h4>
			
				</div>
				<div className="card-body">
					{users.map((curEle,index)=>(
						<div className="d-flex align-items-center mb-4" key={index}>
							<div className="recent-customer me-3">
								<img src={logo} width="50" alt="" />
							</div>
							<div>
								<h5 className="mb-0">{curEle.name}</h5>
								<p className="font-w600 mb-0 text-primary">{curEle.email}</p>
							</div>
						</div>	
					))}	
				</div>
			</div>
		</>
	)
}
export default RecentCustomer;
