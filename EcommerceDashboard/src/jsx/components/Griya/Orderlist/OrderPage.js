import React, { useState,useEffect } from 'react';
import {Dropdown, Modal} from 'react-bootstrap';
import axios from 'axios';
import Select from "react-select";
import { toast, ToastContainer } from 'react-toastify';
  import "react-toastify/dist/ReactToastify.css";


const OrderPage = ({productList,productListHandler}) =>{
   const [postModal,setPostModal]=useState(false)
	const [category,setCategory]=useState('')
	const [company,setCompany]=useState('')
	const [companylist,setcompanies]=useState([]);
	const [categorys,setCategories]=useState([]);
   const [productInputs,setProductInput]=useState({
	id:'',
	name:'',
	price:'',
	stock:0,
	reviews:0,
	stars:1,
})
const [categoryError,setCategoryError]=useState('')
const [companyError,setCompanyError]=useState('')
const [idError,setIdError]=useState('')
const [nameError,setNameError]=useState('')
const [priceError,setPriceError]=useState('')
const colourOptions = [
	{value:"#22D3EF",label:"#22D3EF"},
{value:"#ff0000",label:"#ff0000"},
{value:"#000000",label:"#000000"},
{value:"#000",label:"#000"},
{value:"#CDD0D0",label:"#CDD0D0"},
 ];
 const ClearIndicator = (props) => {
	const {
	   children = <CustomClearText />,
	   getStyles,
	   innerProps: { ref, ...restInnerProps },
	} = props;
	return (
	   <div
		  {...restInnerProps}
		  ref={ref}
		  style={getStyles("clearIndicator", props)}
	   >
		  <div style={{ padding: "0px 5px" }}>{children}</div>
	   </div>
	);
 };
   const ClearIndicatorStyles = (base, state) => ({
	...base,
	cursor: "pointer",
	color: state.isFocused ? "blue" : "black",
 });
const CustomClearText = () => "clear all";

 const [colors,setColors]=useState([]);
	const deleteProduct=async(id)=>{
		if (window.confirm("Are You want to Delete?")){
		const response=await axios.delete("http://localhost:8000/dashboard/delete_product/"+id)	
		if(response.data.message="Product Deleted"){
			productListHandler()
		}
		}
		
	}
	const EditProduct=async(id)=>{
		setPostModal(true)
		try {
			const response=await axios.get("http://localhost:8000/dashboard/product_singlelist/"+id)
			setProductInput({...productInputs,
				id:response.data._id,
				name:response.data.name,
				price:response.data.price,
				stock:response.data.stock,
				reviews:response.data.reviews,
				stars:response.data.stars
			})
			setCategory(response.data.category)
			setCompany(response.data.company)
			let arr=[]
			response.data.colors.map((cur)=>{
				arr.push({value:cur,label:cur})
				console.log(arr);
				return setColors(arr)
			})
		} catch (error) {
			
		}
	}
	const EditProductHandler=async()=>{
		try {
			const {id,name,price,stock,reviews,stars}=productInputs;
			if( !id || !name || !category || !price || !company ){
				toast.error("Select all Required Fields"
					, {
					position: toast.POSITION.TOP_RIGHT
					});	
				
					if(id===''){
					setIdError("Enter Product ID")
					}
					if(name===''){
						setNameError('Enter Product Name')
					}
					if(category===''){
						setCategoryError('Select Product Category')
					}
					if(price===''){
						setPriceError('Enter Price')
					}
					if(company===''){
						setCompanyError('Select Company')
					}
			}else{
				const response=await axios.patch("http://localhost:8000/dashboard/edit_product",{
					id,name,price,stock,reviews,stars,category,company,colors
				})
				if(response.data.message==='Product Updated'){
					toast.success("Product Edit Successfully", {
						position: toast.POSITION.TOP_RIGHT
						});
						productListHandler()
				}else{
					toast.error(response.data.error
					, {
					position: toast.POSITION.TOP_RIGHT
					});	
				}
			}	
		} catch (error) {
			
		}
	}
	const categoryList=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/catgories_list")
		   setCategories(response.data)
	   }
	   const companiesList=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/company_list")
		setcompanies(response.data)
	   }
	   const inputHandler=(event)=>{
		const {name,value}=event.target;
		setProductInput({...productInputs,[name]:value})
		  }
	   useEffect(()=>{
		categoryList();
		companiesList();
	   },[])
	return(		
		<div className="table-responsive fs-14">
			<div id="example_order" className="dataTables_wrapper no-footer">
				<table
					id="example2"
					className="table display mb-4 dataTablesCard order-table shadow-hover card-table dataTable no-footer"
					role="grid"
					aria-describedby="example2_info"
				>
					<thead>
						<tr role="row">
							
							<th>Product ID</th>
							<th>Product Name</th>
							<th>Category</th>
							<th>Company</th>
							<th>Stock Qty</th>
							<th>Price</th>
							<th>Reviews</th>
							<th>Colors</th>
							<th>Action</th>
						</tr>
					</thead>
					<tbody>
					{
					productList.length>0 &&	productList.map((curEle)=>{
							return <tr role="row" className="odd">
							
							<td>{curEle.id}</td>
							<td >{curEle.name}</td>
							<td>{curEle.category}</td>
							<td>{curEle.company}</td>
							<td>{curEle.stock}</td>
							<td>{Number(curEle.price).toLocaleString()}</td>
							<td>{curEle.reviews}</td>
                            <td>{curEle.colors.map((curColor, index) => {
            return (
              <button
                key={index}
                type="button"
                value={curColor}
                name="color"
                style={{ backgroundColor: curColor,height:'20px',width:'20px',borderRadius:'50%'}}
                >
              </button>
            );
          })}</td>
							<td><Dropdown className="dropdown ml-auto">
				<Dropdown.Toggle as="div" className="btn-link i-false" data-bs-toggle="dropdown" >
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
						<path d="M11.0005 12C11.0005 12.5523 11.4482 13 12.0005 13C12.5528 13 13.0005 12.5523 13.0005 12C13.0005 11.4477 12.5528 11 12.0005 11C11.4482 11 11.0005 11.4477 11.0005 12Z" stroke="#3E4954" stroke-width="2" stroke-linecap="round" strokeLinejoin="round"></path>
						<path d="M18.0005 12C18.0005 12.5523 18.4482 13 19.0005 13C19.5528 13 20.0005 12.5523 20.0005 12C20.0005 11.4477 19.5528 11 19.0005 11C18.4482 11 18.0005 11.4477 18.0005 12Z" stroke="#3E4954" stroke-width="2" stroke-linecap="round" strokeLinejoin="round"></path>
						<path d="M4.00049 12C4.00049 12.5523 4.4482 13 5.00049 13C5.55277 13 6.00049 12.5523 6.00049 12C6.00049 11.4477 5.55277 11 5.00049 11C4.4482 11 4.00049 11.4477 4.00049 12Z" stroke="#3E4954" stroke-width="2" stroke-linecap="round" strokeLinejoin="round"></path>
					</svg>
				</Dropdown.Toggle>
				<Dropdown.Menu className="dropdown-menu dropdown-menu-right">
					<Dropdown.Item className="text-black" onClick={()=>deleteProduct(curEle._id)}>Delete Product</Dropdown.Item>
					<Dropdown.Item className="text-black" onClick={()=>EditProduct(curEle.id)}>Edit Product</Dropdown.Item>
				</Dropdown.Menu>
			</Dropdown></td>
						</tr>
						})
					}
						
						
					</tbody>
				</table>
				<Modal className="modal fade"  show={postModal} onHide={setPostModal} >
					<div className="" role="document">
						<div className="">
						<ToastContainer />
							<form onSubmit={(e)=>{e.preventDefault(); setPostModal(false)}}>
								<div className="modal-header">
									<h4 className="modal-title fs-20">Add Task</h4>
									<button type="button" className="btn-close" onClick={()=> setPostModal(false)} data-dismiss="modal"></button>
								</div>
								<div className="modal-body">
									<i className="flaticon-cancel-12 close"></i>
									<div className="add-contact-box">
										<div className="add-contact-content">
										
											 <div className="form-group mb-3">
												<div className="contact-name">
													<input type="text"  className="form-control"  autocomplete="off"
														name="id" required="required" value={productInputs.id} hidden
														placeholder="Product Id"
													/>
													{ productInputs.id==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{idError}</span>}

												</div>
											</div>
                                            <div className="form-group mb-3">
												<label className="text-black font-w500">Product Name</label>
												<div className="contact-name">
													<input type="text"  className="form-control"  autocomplete="off"
														name="name" required="required" value={productInputs.name} onChange={inputHandler}
														placeholder="product Name"
													/>
													{ productInputs.name==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{nameError}</span>}

												</div>
											</div>
                                            <div className="form-group mb-3">
												<label className="text-black font-w500">Reviews</label>
												<div className="contact-occupation">
													<input type="text"   autocomplete="off"
														name="reviews" required="required" value={productInputs.reviews} onChange={inputHandler}
														className="form-control" placeholder="price" 
													/>
												</div>
											</div>
											<div className="form-group mb-3">
												<label className="text-black font-w500">Price</label>
												<div className="contact-occupation">
													<input type="number"  autocomplete="off"
                                                        name="price" required="required" value={productInputs.price} onChange={inputHandler}
														className="form-control" placeholder="stock qty" 
													/>
															{ productInputs.price==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{priceError}</span>}
												</div>
											</div> 
											<div className="form-group mb-3">
												<label className="text-black font-w500">Stock Quantity</label>
												<div className="contact-occupation">
													<input type="number"  autocomplete="off"
                                                        name="stock" required="required" value={productInputs.stock} onChange={inputHandler}
														className="form-control" placeholder="stock qty" 
													/>
												</div>
											</div>
											<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Product Category <span className="required text-danger">*</span></label>
															
																		
																<select value={category} onChange={(e)=>setCategory(e.target.value)} class="form-control">
																<option value="">Select Category</option>
																{
																	categorys.map((curEle)=>{
																	return  <option key={curEle.id} value={curEle.CategoryName}>{curEle.CategoryName}</option>
																})
															}
       															
    															  </select>
															{ category==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{categoryError}</span>}

															
														</div>
														<div className="form-group mb-3 row">
															<label htmlFor="email" className="text-black font-w600"> Company <span className="required text-danger">*</span></label>
															
																<select value={company} onChange={(e)=>setCompany(e.target.value)} class="form-control">
																<option value="">Select Company</option>
																
																{
																companylist.map((curEle)=>{
																	return  <option key={curEle.id} value={curEle.CompanyName}>{curEle.CompanyName}</option>
																})
															}
															{ company==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{companyError}</span>}
														
    															  </select>
															
														</div>
											<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Colors</label>
															<Select
															   closeMenuOnSelect={false}
															   components={{ ClearIndicator }}
															   styles={{ clearIndicator: ClearIndicatorStyles }}
															   isMulti
															   options={colourOptions}
															   value={colors}
															   onChange={setColors}
															/></div> 
											<div className="form-group mb-3">
												<label className="text-black font-w500">Star Rating (between 1-5)</label>
												<div className="contact-occupation">
													<input type="number"  autocomplete="off" step='any'
                                                        name="stars" required="required" value={productInputs.stars} onChange={inputHandler}
														className="form-control" placeholder="stock qty" 
													/>
												</div>
											</div> 
										</div>
									</div>
								</div>
								<div className="modal-footer">
                                    <button type="submit" className="btn btn-primary" onClick={EditProductHandler}>Edit Product</button>  
                                    <button type="button" onClick={()=> setPostModal(false)} className="btn btn-danger"> <i className="flaticon-delete-1"></i> Discard</button>      
								</div>
							</form>
                            
						</div>
					</div>
				</Modal>
			</div>
		</div>		
	)
}
export default OrderPage;	