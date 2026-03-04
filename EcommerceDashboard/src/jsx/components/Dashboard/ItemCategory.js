import React,{useState,useEffect} from 'react'
import { Button, Modal,Dropdown } from "react-bootstrap";
import { toast, ToastContainer } from 'react-toastify';
  import "react-toastify/dist/ReactToastify.css";
import axios from 'axios';
const ItemCategory = () => {
    const [sendMessage, setSendMessage] = useState(false);
    const [EditCategory, setEditCategory] = useState(false);
    const [CategoryCode,setCategoryCode]=useState('')
    const [CategoryName,setCategoryName]=useState('')
    const [CategoryId,setCategoryId]=useState('')
    const [CategoryCode1,setCategoryCode1]=useState('')
    const [CategoryName1,setCategoryName1]=useState('')
      const [categorys,setCategories]=useState([]);
    const categoryHandler=async()=>{
        if(!CategoryCode || !CategoryName){
            toast.error("Please enter required fields"
                , {
                position: toast.POSITION.TOP_RIGHT
                });
        }else{
       const response=await axios.post("http://localhost:8000/dashboard/insert_category",{
        CategoryCode,CategoryName
       })
       if(response.data.message==='Category Created'){
        categoryList();
        toast.success("Category Created", {
            position: toast.POSITION.TOP_RIGHT
            });
            setCategoryCode("")
            setCategoryName("")
       }else{
        toast.error(response.data.error
                , {
                position: toast.POSITION.TOP_RIGHT
                });
       }
        }
    }
    const categoryUpdateHandler=async()=>{
        if(!CategoryCode1 || !CategoryName1){
            toast.error("Please enter required fields"
                , {
                position: toast.POSITION.TOP_RIGHT
                });
        }else{
       const response=await axios.post("http://localhost:8000/dashboard/update_category",{
        CategoryCode:CategoryCode1,CategoryName:CategoryName1,CategoryId
       })
       if(response.data.message==='Category Updated'){
        categoryList();
        toast.success("Category Updated", {
            position: toast.POSITION.TOP_RIGHT
            });
            setCategoryCode1("")
            setCategoryName1("")
       }else{
        toast.error(response.data.error
                , {
                position: toast.POSITION.TOP_RIGHT
                });
       }
        }
    }
    const handleEditClick=(code,name,id)=>{
   setEditCategory(true)
   setCategoryCode1(code)
   setCategoryName1(name)
   setCategoryId(id)
    }
    const categoryList=async()=>{
     const response=await axios.get("http://localhost:8000/dashboard/catgories_list")
        setCategories(response.data)
    }
    const handleDeleteClick=async(id)=>{
        const response=await axios.delete("http://localhost:8000/dashboard/catgories_delete/"+id)
        if(response.data.message==='Category Deleted'){
            categoryList();
            toast.success("Category Deleted", {
                position: toast.POSITION.TOP_RIGHT
                });
           }else{
            toast.error(response.data.error
                    , {
                    position: toast.POSITION.TOP_RIGHT
                    });
           }
    }
    useEffect(()=>{
        categoryList();
    },[])
  return (
    <div className="row">
        <div className="col-xl-12">
					<div className="d-flex flex-wrap">
                    <ToastContainer />
					{/* <div className="mt-4"> */}
										<Button as="a" href="#" className="btn btn-primary mb-1 ms-1" onClick={() => setSendMessage(true)}>Add Category</Button>
									{/* </div> */}
									<Modal className="modal fade" show={sendMessage}>
									<div className="modal-content">
										<div className="modal-header">
											<h5 className="modal-title">Add New Category</h5>
											<Button variant="" type="button" className="btn-close" data-dismiss="modal" onClick={() => setSendMessage(false)}>
												
											</Button>
										</div>
										<div className="modal-body">
											<form className="comment-form" onSubmit={(e) => { e.preventDefault(); setSendMessage(false); }}>
												<div className="row">
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="author" className="text-black font-w600">  Category Code <span className="required text-danger">*</span> </label>
															<input type="text" className="form-control" value={CategoryCode} onChange={(e)=>setCategoryCode(e.target.value)}  name="Author" placeholder="like LP,SA,.." />
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Category Name <span className="required text-danger">*</span></label>
															<input type="text" className="form-control" value={CategoryName} onChange={(e)=>setCategoryName(e.target.value)}  placeholder="Category Name..." name="name"/>
														</div>
													</div>
													
													<div className="col-lg-12">
														<div className="form-group mb-3">
															<input type="submit" value="Post Category" onClick={categoryHandler} className="submit btn btn-primary" name="submit"/>
														</div>
													</div>
												</div>
											</form>
										</div>
									</div>
								</Modal>
									<Modal className="modal fade" show={EditCategory}>
									<div className="modal-content">
										<div className="modal-header">
											<h5 className="modal-title">Edit Category</h5>
											<Button variant="" type="button" className="btn-close" data-dismiss="modal" onClick={() => setEditCategory(false)}>
												
											</Button>
										</div>
										<div className="modal-body">
											<form className="comment-form" onSubmit={(e) => { e.preventDefault(); setEditCategory(false); }}>
												<div className="row">
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="author" className="text-black font-w600">  Category Code <span className="required text-danger">*</span> </label>
															<input type="text" className="form-control" value={CategoryCode1} onChange={(e)=>setCategoryCode1(e.target.value)}  name="Author" placeholder="like LP,SA,.." />
														</div>
													</div>
													<div className="col-lg-6">
														<div className="form-group mb-3">
															<label htmlFor="email" className="text-black font-w600"> Category Name <span className="required text-danger">*</span></label>
															<input type="text" className="form-control" value={CategoryName1} onChange={(e)=>setCategoryName1(e.target.value)}  placeholder="Category Name..." name="name"/>
														</div>
													</div>
													
													<div className="col-lg-12">
														<div className="form-group mb-3">
															<input type="submit" value="Update Category" onClick={categoryUpdateHandler} className="submit btn btn-primary" name="submit"/>
														</div>
													</div>
												</div>
											</form>
										</div>
									</div>
								</Modal>
							
					
					</div>
				</div>
                <div className="col-xl-12">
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
						    <th>Date</th>
							<th>Category Code</th>
							<th>Category Name</th>
							<th>Actions</th>
							
						</tr>
					</thead>
					<tbody>
                    {
                        categorys.map((curEle)=>{
                            return <tr role="row" className="odd" key={curEle.id}>
							{curEle.Date !==null ? <td>{curEle.Date.slice(0,10)}</td>: <td></td>}
							<td class="wspace-no">{curEle.CategoryCode}</td>
							<td>{curEle.CategoryName}</td>
							<td>     <Dropdown className="">
                                    <Dropdown.Toggle variant="" as="div" className="btn-link i-false" >	
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
											<path d="M12 13C12.5523 13 13 12.5523 13 12C13 11.4477 12.5523 11 12 11C11.4477 11 11 11.4477 11 12C11 12.5523 11.4477 13 12 13Z" stroke="#342E59" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
											<path d="M12 6C12.5523 6 13 5.55228 13 5C13 4.44772 12.5523 4 12 4C11.4477 4 11 4.44772 11 5C11 5.55228 11.4477 6 12 6Z" stroke="#342E59" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
											<path d="M12 20C12.5523 20 13 19.5523 13 19C13 18.4477 12.5523 18 12 18C11.4477 18 11 18.4477 11 19C11 19.5523 11.4477 20 12 20Z" stroke="#342E59" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
										</svg>                                    </Dropdown.Toggle>	
                                    <Dropdown.Menu alignRight={true} className="dropdown-menu-right">
                                        <Dropdown.Item 
                                             onClick={() => handleEditClick(curEle.CategoryCode,curEle.CategoryName,curEle.id)}
                                        >Edit
                                        </Dropdown.Item>
                                        <Dropdown.Item className="text-danger"
                                             onClick={()=>handleDeleteClick(curEle.id)}
                                        >Delete
                                        </Dropdown.Item>		
                                    </Dropdown.Menu>	
                                </Dropdown></td>
						</tr>
                        })
                    }
						
						
					
				
					
					</tbody>
				</table>
				
			</div>
		</div>
                </div>
    </div>
  )
}

export default ItemCategory