import React from "react";
import ReactApexChart from "react-apexcharts";
import axios from "axios";
class PieChart extends React.Component {
	

	componentDidMount() {
		this.props.categorys.length>0&& this.props.categorys.map((cur)=>{
			return this.state.labels.push(cur.CategoryName)
		})
		setTimeout(()=>{
			const fun=async()=>{
			let response=await axios.get("http://localhost:8000/dashboard/categories_numbers",{
			params:{category:this.state.labels}
				})
				this.state.series=response.data
					}
					fun();
		},500)
		
	  }
	constructor(props) {
		super(props);
		this.state = {
			series: [],
			labels: [],
			options: { xaxis: {
				categories: [1991, 1992, 1993, 1994, 1995]
			  }},
		};
	}

	render() {
		return (
			<div id="chart" >
				<ReactApexChart
				  options={this.state.options}
				  series={this.state.series}
				  type="donut"
				  height={250}
				/>
			</div>
		);
	}
}

export default PieChart;