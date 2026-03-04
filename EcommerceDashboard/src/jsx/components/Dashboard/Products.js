import React,{useState,useEffect} from 'react';
import {Link} from 'react-router-dom';
import PageHead from '../Griya/PageHead';
import OrderPage from '../Griya/Orderlist/OrderPage';
import Select from "react-select";
import { toast, ToastContainer } from 'react-toastify';
  import "react-toastify/dist/ReactToastify.css";
import axios from 'axios';
import { Button, Dropdown, Modal } from "react-bootstrap";
const Products = () =>{
	const [data, setData] = useState("Newest")
	const [companylist,setcompanies]=useState([]);
	const [categorys,setCategories]=useState([]);
	const [company,setCompany]=useState('')
	const [category,setCategory]=useState('')
	const [image1,setImage1]=useState('')
	const [image2,setImage2]=useState('')
	const [image3,setImage3]=useState('')
	const [image4,setImage4]=useState('')
	const [productSearch,setProductSearch]=useState('')
	const [totalproducts,setTotalProducts]=useState(0)
	const [totalCompany,setTotalCompany]=useState(0)
	const [productList,setProductList]=useState([])
	const [productData,setProductData]=useState([])
	const [categoryError,setCategoryError]=useState('')
	const [companyError,setCompanyError]=useState('')
	const [idError,setIdError]=useState('')
	const [nameError,setNameError]=useState('')
	const [priceError,setPriceError]=useState('')
	const [productInputs,setProductInput]=useState({
		id:'',
		name:'',
		price:'',
        description:'',
		stock:0,
		reviews:0,
		stars:1,
	})
   const [colors,setColors]=useState([]);
	const [sendMessage, setSendMessage] = useState(false);
	const [featured,setFeatured]=useState(false)
	const [shipping,setShipping]=useState(false)
	const colourOptions = [
		{value:"#22D3EF",label:"#22D3EF"},
{value:"#ff0000",label:"#ff0000"},
{value:"#000000",label:"#000000"},
{value:"#000",label:"#000"},
{value:"#CDD0D0",label:"#CDD0D0"},
	 ];


	 //product Search

	 const getProductSearch=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/productsearch/"+productSearch)
		setProductList(response.data)
		
	 }
	 const productSearchHandller=(e)=>{
		setProductSearch(e.target.value)
		 getProductSearch()
	 }
	 const clearHandler=()=>{
		productListHandler();
		setProductSearch("");
		setData("Newest")

	 }
	 const OrderbyHandler=async(order)=>{
		console.log(order);
		setData(order)
		if(order==='Oldest'){
			const response=await axios.get("http://localhost:8000/dashboard/product_orderlist")
			setProductList(response.data)
		}else{
		   productListHandler()
		}
	 }
const CustomClearText = () => "clear all";

	const companiesList=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/company_list")
		setcompanies(response.data)
	   }
	   const categoryList=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/catgories_list")
		   setCategories(response.data)
	   }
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
	 const filterHandler=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/filterproduct_byletter")
		setProductList(response.data)
	 }
// add product function
const addProductHandler=async()=>{
	try {
		const {id,name,price,description,stock,reviews,stars}=productInputs;
		if(!image1 || !image2 || !image3 || !image4 || !id || !name || !category || !price || !company ){
			toast.error("Select all Required Fields"
				, {
				position: toast.POSITION.TOP_RIGHT
				});	
				if(!image1 || !image2 || !image3 || !image4){
					toast.error("Select all four images"
					, {
					position: toast.POSITION.TOP_RIGHT
					});	
				}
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
		
		 const formData = new FormData();
		formData.append("image1",image1)
		 formData.append("image2",image2)
		 formData.append("image3",image3)
		 formData.append("image4",image4)
		 formData.append("id",id)
		 formData.append("name",name)
		 formData.append("price",price)
		 formData.append("description",description)
		 formData.append("stock",stock)
		 formData.append("reviews",reviews)
		 formData.append("stars",stars)
		 formData.append("company",company)
		 formData.append("category",category)
		 formData.append("colors",JSON.stringify(colors))
		 formData.append("featured",featured)
		 formData.append("shipping",shipping)
		const response=await axios.post("http://localhost:8000/dashboard/add_product",
			formData

		)
		if(response.data.message==='New Product Inserted'){
			toast.success("New Product Inserted", {
                position: toast.POSITION.TOP_RIGHT
                });
				CompanyCounter()
		productsCounter()
		productAllData()
        categoryList();
		companiesList();
		productListHandler()
				setProductInput({
					id:'',
					name:'',
					price:'',
       				description:'',
					stock:0,
					reviews:0,
					stars:1,
				})
				setCompany('')
				setCategory('') 
				setImage1('')
				setImage2('')
				setImage3('')
				setImage4('') 
				setFeatured(false)
				setShipping(false)
		}else{
            toast.error(response.data.error
                    , {
                    position: toast.POSITION.TOP_RIGHT
                    });
           }
		}
	} catch (error) {
		toast.error(error
			, {
			position: toast.POSITION.TOP_RIGHT
			});
	}
}


	 const inputHandler=(event)=>{
   const {name,value}=event.target;
   setProductInput({...productInputs,[name]:value})
	 }
	 const productListHandler=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/product_list")
		setProductList(response.data)
	 }
	 const productsCounter=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/counts_products")
		setTotalProducts(response.data)
	}
	
	const CompanyCounter=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/counts_products")
		setTotalCompany(response.data)
	}
	
	const productAllData=async()=>{
		const response=await axios.get("http://localhost:8000/dashboard/product_datalist")
		setProductData(response.data)
	}
	   useEffect(()=>{
		CompanyCounter()
		productsCounter()
		productAllData()
        categoryList();
		companiesList();
		productListHandler()
    },[])
   
	return(
		<>
			<PageHead activePage="Product List"  pageName="Product List" />	
			<div className="row">
				<div className="col-xl-3 col-md-6">
					<div className="card">
						<div className="card-body">
							<div className="d-flex align-items-center">
								<div className="order-user">
									<i className="fas fa-store text-white bg-primary"></i>
								</div>
								<div className="ms-4 customer">
									<h2 className="mb-0  font-w600">{totalproducts}</h2>
									<p className="mb-0 font-w500">Total Products</p>
								</div>
							</div>
						</div>
					</div>
				</div>
				<div className="col-xl-3 col-md-6">
					<div className="card">
						<div className="card-body">
							<div className="d-flex align-items-center">
								<div className="order-user">
									<i className="far fa-building bg-warning text-white"></i>
								</div>
								<div className="ms-4 customer">
									<h2 className="mb-0  font-w600">{totalCompany}</h2>
									<p className="mb-0  font-w500">Total Companies</p>
								</div>
							</div>
						</div>
					</div>
				</div>
				<div className="col-xl-6">
					<div className="card">
						<div className="card-body">
							
							{
								productData.map((curr,index)=>{
									return <div className="row order-card text-center" key={index}>
								<div className="col-4 customer">
									<h2 className="mb-0  font-w600">{curr.total_reviews}</h2>
									<p className="mb-0 font-w500">Reviews</p>
								</div>
								<div className="col-4 customer">
									<h2 className="mb-0 font-w600">{Number(curr.total_stock).toLocaleString()}</h2>
									<p className="mb-0  font-w500">Stock Quantity</p>
								</div>
								<div className="col-4 border-0 customer">
									<h2 className="mb-0 font-w600">{Number(curr.total_price).toLocaleString()}</h2>
									<p className="mb-0 font-w500">Stock Price</p>
								</div>
							</div>
								})
							}
							
						</div>
					</div>
				</div>
				<div className="col-xl-12">
					<div className="d-flex flex-wrap">
					{/* <div className="mt-4"> */}
                    <ToastContainer />
										<Button as="a" href="#" className="btn btn-primary mb-1 ms-1" onClick={() => setSendMessage(true)}>Add Product</Button>
									{/* </div> */}
									<Modal className="modal fade" show={sendMessage}>
									<div className="modal-content">
										<div className="modal-header">
											<h5 className="modal-title">Add New Product</h5>
											<Button variant="" type="button" className="btn-close" data-dismiss="modal" onClick={() => setSendMessage(false)}>
												
											</Button>
										</div>
										<div className="modal-body">
											<form className="comment-form" encType="multipart/form-data" onSubmit={(e) => { e.preventDefault(); setSendMessage(false); }} >
												<div className="row">
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="author" className="text-black font-w600">  Product ID <span className="required text-danger">*</span> </label>
															<input type="text" className="form-control" value={productInputs.id} onChange={inputHandler}  name="id" placeholder="id" />
															{ productInputs.id==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{idError}</span>}
														
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Product Name <span className="required text-danger">*</span></label>
															<input type="text" className="form-control"  placeholder="name..." onChange={inputHandler} value={productInputs.name} name="name"/>
															{ productInputs.name==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{nameError}</span>}
														
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Price <span className="required text-danger">*</span></label>
															<input type="number" className="form-control" value={productInputs.price} onChange={inputHandler}  placeholder="price..." name="price"/>
															{ productInputs.price==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{priceError}</span>}
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3 row">
															<label htmlFor="email" className="text-black font-w600"> Company <span className="required text-danger">*</span></label>
															
																<select value={company} onChange={(e)=>setCompany(e.target.value)} class="form-control">
																<option value="">Select Company</option>
																
																{
																companylist.map((curEle)=>{
																	return  <option key={curEle.id} value={curEle.CompanyName}>{curEle.CompanyName}</option>
																})
															}
       															
    															  </select>
															{ company==='' &&  <span  style={{color:'#DB4437',fontSize:'11px'}} >{companyError}</span>}

														</div>
													</div>
													<div className="col-lg-12">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Colors</label>
															<Select
															   closeMenuOnSelect={false}
															   components={{ ClearIndicator }}
															   styles={{ clearIndicator: ClearIndicatorStyles }}
															   isMulti
															   options={colourOptions}
															   onChange={setColors}
															/></div>
													</div>
													
													<div className="col-lg-6">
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
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Stock Quantity </label>
															<input type="number" className="form-control"  placeholder="qty..." name="stock" value={productInputs.stock} onChange={inputHandler}/>
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Total Reviews </label>
															<input type="number" className="form-control"  placeholder="reviews..." name="reviews" value={productInputs.reviews} onChange={inputHandler} />
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Star Rating (between 1-5)</label>
															<input type="number" className="form-control"  placeholder="must be between 1 to 5" onChange={inputHandler} value={productInputs.stars} name="stars" />
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Image 1 <span className="required text-danger">*</span></label>
															<input
            												  type="file"
            												  onChange={(e) => {
           												     setImage1(e.target.files[0]);
          															    }}
          												    name="image"
          															  />
													</div></div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Image 2 <span className="required text-danger">*</span></label>
															<input
															   type="file"
															   onChange={(e) => {
															     setImage2(e.target.files[0]);
															   }}
															   name="image2"
															 />
													</div></div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Image 3 <span className="required text-danger">*</span></label>
															<input
															   type="file"
															   onChange={(e) => {
															     setImage3(e.target.files[0]);
															   }}
															   name="image3"
															 />
													</div></div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Image 4 <span className="required text-danger">*</span></label>
															<input
															   type="file"
															   onChange={(e) => {
															     setImage4(e.target.files[0]);
															   }}
															   name="image4"
															 />
													</div></div>
													<div className="col-lg-12">
														<div className="form-group mb-3">
															<label htmlFor="comment" className="text-black font-w600">Description</label>
															<textarea rows={8} className="form-control" name="description" placeholder="description" onChange={inputHandler} value={productInputs.description} />
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<div class="form-check form-switch">
 														 <input class="form-check-input" type="checkbox" role="switch" id="flexSwitchCheckDefault" onChange={()=>setFeatured(!featured)} />
 														 <label class="form-check-label" for="flexSwitchCheckDefault">Featured</label>
																</div>
															</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<div class="form-check form-switch">
 														 <input class="form-check-input" type="checkbox" role="switch" id="flexSwitchCheckDefault" onChange={()=>setShipping(!shipping)} />
 														 <label class="form-check-label" for="flexSwitchCheckDefault">Shipping</label>
																</div>
															</div>
													</div>
													<div className="col-lg-12">
														<div className="form-group mb-3">
															<input type="submit" value="Post Comment" className="submit btn btn-primary" onClick={addProductHandler} name="submit"/>
														</div>
													</div>
												</div>
											</form>
										</div>
									</div>
								</Modal>
						<div className="table-search mb-3 pe-3">	
							<div className="input-group search-area">
								<input type="text" className="form-control" placeholder="Search by Product ID or Product Name" value={productSearch} onChange={productSearchHandller} />
								<span className="input-group-text"><Link to={"#"}><i className="flaticon-381-search-2" onClick={getProductSearch}></i></Link></span>
							</div>
						</div>	
						<div className="newest mb-3 me-3">
							
							<Dropdown className="default-select-btn">
								<Dropdown.Toggle as="div" className="form-control btn i-false">
									{data} <i className="fas fa-angle-down scale4 text-primary ms-1"></i>
								</Dropdown.Toggle>
								<Dropdown.Menu>
									<Dropdown.Item onClick={()=>OrderbyHandler("Newest")}>Newest</Dropdown.Item>
									<Dropdown.Item onClick={()=>OrderbyHandler("Oldest")}>Oldest</Dropdown.Item>
								</Dropdown.Menu>
							</Dropdown>
						</div>	
						<Link to={"#"} className="btn btn-primary me-3 mb-3" onClick={filterHandler}><i className="fas fa-calendar me-3" ></i>Filter</Link>
						<Link to={"#"} className="btn btn-warning mb-3" onClick={clearHandler}><i className="fas fa-redo-alt" ></i></Link>
					</div>
				</div>
				<div className="col-xl-12">
					<OrderPage productList={productList} productListHandler={productListHandler} />
				</div>	
			</div>	
		</>
	)
}
export default Products;