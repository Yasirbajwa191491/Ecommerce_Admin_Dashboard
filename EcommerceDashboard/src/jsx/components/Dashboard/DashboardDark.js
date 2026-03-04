import React,{useContext, useEffect,useState} from 'react';

//Import
import { ThemeContext } from "../../../context/ThemeContext";
import PageHead from '../Griya/PageHead';
import DonutChart from '../Griya/Home/DonutChart';
import CustomerMap from '../Griya/Home/CustomerMap';
import OverView from '../Griya/Home/OverView';
import PieChartSection from '../Griya/Home/PieChartSection';
import PropetiesMap from '../Griya/Home/PropetiesMap';
import ProgressBar from '../Griya/Home/ProgressBar';
import CustomerReview from '../Griya/Home/CustomerReview';
import RecentCustomer from '../Griya/Home/RecentCustomer';
import axios from 'axios';
const DashboardDark = () => {
	const { changeBackground } = useContext(ThemeContext);
	const [totalusers,setTotalusers]=useState(0)
	const [totalsubscribers,setTotalSubscribers]=useState(0)
	const [totalproducts,setTotalProducts]=useState(0)
	const [totaladmins,setTotalAdmins]=useState(0)
	useEffect(() => {
		changeBackground({ value: "light", label: "Light" });
		const usersCounter=async()=>{
			const response=await axios.get("http://localhost:8000/dashboard/counts_users")
			setTotalusers(response.data)
		}
		usersCounter()
		const subscribersCounter=async()=>{
			const response=await axios.get("http://localhost:8000/dashboard/counts_subscribers")
            setTotalSubscribers(response.data)
		}
		subscribersCounter()
		const productsCounter=async()=>{
			const response=await axios.get("http://localhost:8000/dashboard/counts_products")
            setTotalProducts(response.data)
		}
		productsCounter()
		const adminCounter=async()=>{
			const response=await axios.get("http://localhost:8000/dashboard/counts_admin")
            setTotalAdmins(response.data)
		}
		adminCounter()
	}, []);
	useEffect(() => {
		changeBackground({ value: "dark", label: "Dark" });
	}, []);
	return(
		<>
			<PageHead activePage="Dashboard"  pageName="Dashboard" />
			<div className="row">
				<div className="col-xl-3 col-sm-6">
					<div className="card">
						<div className="card-body d-flex align-items-center justify-content-between">
							<div className="card-data me-2">
								<h5>Total Users</h5>
								<h2 className="fs-40 font-w600">{totalusers}</h2>
							</div>
							<DonutChart value={totalusers} backgroundColor="rgb(33,111,237)"
								backgroundColor2= "rgba(242, 246, 252)"
							/>
						</div>
					</div>
				</div>
				<div className="col-xl-3 col-sm-6">
					<div className="card">
						<div className="card-body d-flex align-items-center justify-content-between">
							<div className="card-data me-2">
								<h5>Total Products</h5>
								<h2 className="fs-40 font-w600">{totalproducts}</h2>
							</div>
							<DonutChart value={totalproducts} backgroundColor="rgb(56, 226, 93)"
								backgroundColor2= "rgba(242, 246, 252)"
							/>
						</div>
					</div>
				</div>
				<div className="col-xl-3 col-sm-6">
					<div className="card">
						<div className="card-body d-flex align-items-center justify-content-between">
							<div className="card-data me-2">
								<h5>Total Subscribers</h5>
								<h2 className="fs-40 font-w600">{totalsubscribers}</h2>
							</div>
							<DonutChart value={totalsubscribers} backgroundColor="rgb(255, 135, 35)"
								backgroundColor2= "rgba(242, 246, 252)"
							/>
						</div>
					</div>
				</div>
				<div className="col-xl-3 col-sm-6">
					<div className="card">
						<div className="card-body d-flex align-items-center justify-content-between">
							<div className="card-data me-2">
								<h5>Total Admin</h5>
								<h2 className="fs-40 font-w600">{totaladmins}</h2>
							</div>
							<DonutChart value={totaladmins} backgroundColor="rgb(51, 62, 75,1)"
								backgroundColor2= "rgba(242, 246, 252)"
							/>
						</div>
					</div>
				</div>
			</div>		
			<div className="row">
				<div className="col-xl-9 col-xxl-8">
					<div className="row">
						<div className="col-xl-12">
							<CustomerMap />
						</div>
						<div className="col-xl-8 col-xxl-12">
							<OverView />
						</div>
						<div className="col-xl-4 col-xxl-12">
							<PieChartSection />
						</div>
						<div className="col-xl-12">
							<PropetiesMap />
						</div>
					</div>
				</div>
				<div className="col-xl-3 col-xxl-4">
					<div className="row">
						<div className="col-xl-12">
							<ProgressBar />
						</div>
					</div>
					<div className="col-xl-12 col-md-6">
						<CustomerReview />
					</div>
					<div className="col-xl-12 col-md-6">
						<RecentCustomer />
					</div>
				</div>
			</div>
		</>
	)
}
export default DashboardDark;