import React,{useState} from "react";
import { Link } from "react-router-dom";
import { connect } from 'react-redux';
import { useHistory } from "react-router-dom";
import { ToastContainer, toast } from 'react-toastify';
  import 'react-toastify/dist/ReactToastify.css';

// image
import logo from "../../images/shopping-online.jpg";

function Register(props) {
    const [email, setEmail] = useState('');
    const [username, setUsername] = useState('');
    let errorsObj = { email: '', password: '',username };
    const [errors, setErrors] = useState(errorsObj);
    const [password, setPassword] = useState('');
const history=useHistory()

    const onSignUp=async(e)=> {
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
        if (username === '') {
            errorObj.username = 'Username is Required';
            error = true;
        }
        try {
          if (!username || !email || !password) {
            alert('Fill Required Fields');
          } else {
            const data = await fetch('http://localhost:8000/dashboard/signup', {
              method: 'POST',
              credentials: 'include',
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ username, email, password }),
            });
            const Response = await data.json();
            if (Response.message === 'User Created') {
              toast.success("Login Successfully", {
                position: toast.POSITION.TOP_RIGHT
                });
              setErrors(errorObj);
              if (error) return;
              
              // dispatch(signupAction(email, password, props.history));
              localStorage.setItem('yasir-dashboard-token', JSON.stringify(Response.token));
              setTimeout(() => {
                history.push('/login');
              }, 100);
            } else {
              toast.error(Response.error
                , {
                position: toast.POSITION.TOP_RIGHT
              });
            }
          }
        } catch (error) {
          console.log(error);
        }


       
    }
  return (
    <div className="authincation h-100 p-meddle">
      <div className="container h-100">
      <ToastContainer />
        <div className="row justify-content-center h-100 align-items-center">
          <div className="col-md-6">
            <div className="authincation-content">
              <div className="row no-gutters">
                <div className="col-xl-12">
                  <div className="auth-form">
                    <div className="text-center mb-3">
                      <Link to="/login">
                        <img src={logo} alt="logo" width={300} height={200} />
                      </Link>
                    </div>
                    <h4 className="text-center mb-4 ">Sign up your account</h4>
					{props.errorMessage && (
						<div className=''>
							{props.errorMessage}
						</div>
					)}
					{props.successMessage && (
						<div className=''>
							{props.successMessage}
						</div>
					)}
                    <form onSubmit={onSignUp}>
                      <div className="form-group mb-3">
                        <label className="mb-1 ">
                          <strong>Username</strong>
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="username"
                          value={username}
                          onChange={(e)=>setUsername(e.target.value)}
                        />
                      </div>
                      {errors.username && <div>{errors.username}</div>}
                      <div className="form-group mb-3">
                        <label className="mb-1 ">
                          <strong>Email</strong>
                        </label>
                        <input
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							className="form-control"
                          placeholder="hello@example.com"
                        />
                      </div>
					  {errors.email && <div>{errors.email}</div>}
                      <div className="form-group mb-3">
                        <label className="mb-1 ">
                          <strong>Password</strong>
                        </label>
                        <input
                        type="password"
							value={password}
							onChange={(e) =>
								setPassword(e.target.value)
							}
                          className="form-control"
                          defaultValue="Password"
                        />
                      </div>
					  {errors.password && <div>{errors.password}</div>}
                      <div className="text-center mt-4">
                        <button
                          type="submit"
                          className="btn btn-primary btn-block"
                        >
                          Sign me up
                        </button>
                      </div>
                    </form>
                    <div className="new-account mt-3">
                      <p className="">
                        Already have an account?{" "}
                        <Link className="text-primary" to="/login">
                          Sign in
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
  );
};

const mapStateToProps = (state) => {
    return {
        errorMessage: state.auth.errorMessage,
        successMessage: state.auth.successMessage,
        showLoading: state.auth.showLoading,
    };
};

export default connect(mapStateToProps)(Register);

