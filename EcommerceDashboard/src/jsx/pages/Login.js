import React,{ useState } from "react";
import { connect } from 'react-redux';
import { Link } from "react-router-dom";
import logo from "../../images/shopping-online.jpg";
// import { useHistory } from "react-router-dom";
import { ToastContainer, toast } from 'react-toastify';
  import 'react-toastify/dist/ReactToastify.css';
import loginbg from "../../images/login-bg-4.jpg";

function Login (props) {
  const [email, setEmail] = useState('');
    let errorsObj = { email: '', password: '' };
    const [errors, setErrors] = useState(errorsObj);
    const [password, setPassword] = useState('');
  //  const history=useHistory()

    const onLogin=async(e)=> {
        e.preventDefault();

        let error = false;
        const errorObj = { ...errorsObj };
        if (email === '') {
            errorObj.email = 'Email is Required';
            error = true;
        }
        if (password === '') {
            errorObj.password = 'Password is Required';
            error = true;
        }
        setErrors(errorObj);
        if (error) {
			return ;
		}
    try {
      const data = await fetch('http://localhost:8000/dashboard/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      const response = await data.json();
      if (response.message === 'Login Success') {
        toast.success("Login Successfully", {
          position: toast.POSITION.TOP_RIGHT
          });
        localStorage.setItem('yasir-dashboard-token', JSON.stringify(response.token));
          var date = new Date();
          date.setTime(date.getTime() + 24 * 60 * 60 * 1000 * 3); //here is 3 days
          window.document.cookie =
            'username' +
            '=' +
            email +
            ';path=' +
            'ecommerce dashboard' +
            '/#/;expires=' +
            date.toGMTString();
            window.location.assign("http://localhost:3000/ecommerce/dashboard")
      // setTimeout(()=>{
      //   history.push('/dashboard');
      // },1500)
       
      } else {
        toast.error(response.error
          , {
          position: toast.POSITION.TOP_RIGHT
          });
      }
    } catch (error) {
      console.log(error);
    }
    }

  return (
		<div className="login-main-page" style={{backgroundImage:"url("+ loginbg +")"}}>
            <div className="login-wrapper">
                <div className="login-aside-left" >
                    <Link to="/dashboard" className="login-logo">
                    <ToastContainer />
						
            <img src={logo} alt="logo" width={90} height={90}  />

						
                      </Link>
                    <div className="login-description">
                        <h2 className="main-title mb-2">Welcome To E-Commerce Dashboard</h2>
                        <p className=""> It provides your ecommerce team with a clear overview of key financial and website KPIs at any time. In addition, it enables tracking and analysis of essential elements for your ecommerce businesses on a day-to-day basis.</p>
                        <ul className="social-icons mt-4">
                            <li><Link to={"https://www.linkedin.com/in/yasir-sohail-85067b178"}><i className="fab fa-facebook-f"></i></Link></li>
                            <li><Link to={"https://twitter.com/Y191491?t=iPBJ61s3iR5pvRZKt5_l8Q&s=09"}><i className="fab fa-twitter"></i></Link></li>
                            <li><Link to={"https://www.linkedin.com/in/yasir-sohail-85067b178"}><i className="fab fa-linkedin-in"></i></Link></li>
                        </ul>
                        <div className="mt-3 bottom-privacy">
                            <p>Copyright © Designed & Developed by <a href="https://dexignzone.com/" rel="noreferrer" target="_blank">Yasir191491</a> {new Date().getFullYear()}</p>
                        </div>
                    </div>
                </div>
                <div className="login-aside-right">
                    <div className="row m-0 justify-content-center h-100 align-items-center">
                      <div className="p-5">
                        <div className="authincation-content">
                          <div className="row no-gutters">
                            <div className="col-xl-12">
                              <div className="auth-form-1">
                                <div className="mb-4">
                                    <h3 className="dz-title mb-1">Sign in</h3>
                                    <p className="">Sign in by entering information below</p>
                                </div>
                                {props.errorMessage && (
                                    <div className='bg-red-300 text-red-900 border border-red-900 p-1 my-2'>
                                        {props.errorMessage}
                                    </div>
                                )}
                                {props.successMessage && (
                                    <div className='bg-green-300 text-green-900 border border-green-900 p-1 my-2'>
                                        {props.successMessage}
                                    </div>
                                )}
                                <form onSubmit={(e)=>e.preventDefault()}>
                                    <div className="form-group">
                                        <label className="mb-2 ">
                                          <strong>Email</strong>
                                        </label>
                                        <input type="email" className="form-control"
											value={email}
                                           onChange={(e) => setEmail(e.target.value)}
										   placeholder="Type Your Email Address"
                                        />
                                      {errors.email && <div className="text-danger fs-12">{errors.email}</div>}
                                    </div>
                                    <div className="form-group">
                                        <label className="mb-2 "><strong>Password</strong></label>
                                        <input
                                          type="password"
                                          className="form-control"
                                          value={password}
										  placeholder="Type Your Password"
                                            onChange={(e) =>
                                                setPassword(e.target.value)
                                            }
                                        />
                                        {errors.password && <div className="text-danger fs-12">{errors.password}</div>}
                                    </div>
                                  <div className="form-row d-flex justify-content-between mt-4 mb-2">
                                    <div className="form-group">
                                      <div className="custom-control custom-checkbox ml-1 ">
                                        <input
                                          type="checkbox"
                                          className="custom-control-input"
                                          id="basic_checkbox_1"
                                        />
                                        <label
                                          className="custom-control-label"
                                          htmlFor="basic_checkbox_1"
                                        >
                                          Remember my preference
                                        </label>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-center">
                                    <button
                                      type="submit"
                                      className="btn btn-primary btn-block" onClick={onLogin}
                                    >
                                      Sign In
                                    </button>
                                  </div>
                                </form>
                                <div className="new-account mt-2">
                                  <p className="">
                                    Don't have an account?{" "}
                                    <Link className="text-primary" to="./page-register">
                                      Sign up
                                    </Link>
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                </div>
            </div>
        </div>
	);
};

const mapStateToProps = (state) => {
    return {
        errorMessage: state.auth.errorMessage,
        successMessage: state.auth.successMessage,
        showLoading: state.auth.showLoading,
    };
};
export default connect(mapStateToProps)(Login);
