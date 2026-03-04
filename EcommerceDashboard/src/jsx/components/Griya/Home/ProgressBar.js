import React,{useEffect,useState} from 'react';
import axios from 'axios';
const ProgressBar = ()=>{
	const [productData,setProductData]=useState([])
	const productAllData=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/product_datalist")
		setProductData(response.data)
	}
	useEffect(()=>{
		productAllData()
	},[])
	return(
		<>
		{
								productData.map((curr,index)=>{
		return	<div className="card" key={index}>
				<div className="card-body pb-3">
					<p className="mb-2 d-flex  fs-16 text-black font-w500">Product Reviews
						<span className="ms-auto text-dark fs-14 font-w400">{curr.total_reviews}</span>
					</p>
					<div className="progress mb-4" style={{height:"18px"}}>
						<div className="progress-bar bg-primary progress-animated" style={{width:(curr.total_reviews/500)*100, height:"18px"}} role="progressbar">
							<span className="sr-only">60% Complete</span>
						</div>
					</div>
					<p className="mb-2 d-flex  fs-16 text-black font-w500">Stock Quantity
						<span className="ms-auto text-dark fs-14 font-w400">{Number(curr.total_stock).toLocaleString()}</span>
					</p>
					<div className="progress mb-3" style={{height:"18px"}}>
						<div className="progress-bar bg-primary progress-animated" style={{width:(curr.total_stock/500)*100, height:"18px"}} role="progressbar">
							<span className="sr-only">90% Complete</span>
						</div>
					</div>
					<p className="mb-2 d-flex  fs-16 text-black font-w500">Stock Price
						<span className="ms-auto text-dark fs-14 font-w400">{Number(curr.total_price).toLocaleString()}</span>
					</p>
					<div className="progress mb-3" style={{height:"18px"}}>
						<div className="progress-bar bg-primary progress-animated" style={{width:(curr.total_price/1500000)*100, height:"18px"}} role="progressbar">
							<span className="sr-only">50% Complete</span>
						</div>
					</div>
				</div>
			</div>
								})
		}
		</>
	)
} 
export default ProgressBar;