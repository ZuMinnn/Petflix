import React, { useState } from 'react'
import './Login.css'
import logo from '../../assets/Plogo.png'
import { signup } from '../../firebase'
import { login } from '../../firebase'
import netflix_spinner from '../../assets/netflix_spinner.gif'



const Login = () => {

  const [signState, setSignState] = useState("Đăng nhập")
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const user_auth = async (event) => {
    event.preventDefault();
    setLoading(true);
    if (signState === "Đăng nhập") {
      await login(email, password);
    } else {
      await signup(name, email, password);
    }
    setLoading(false);
  };


  return (
    loading?<div className="login-spinner"><img src={netflix_spinner} alt="Đang tải..." /></div>:
    <div className='login'>
      <img src={logo} className='login-logo' alt="Logo Petflix" />
      <div className="login-form">
        <h1>{signState}</h1>
        <form >
          {signState==="Đăng ký"? <input value={name} onChange={(e) => setName(e.target.value)} type="text" placeholder='Họ và tên'  />:<></>}
         
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder='Email của bạn'  />
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder='Mật khẩu'  />
          <button onClick={user_auth} type='submit'>{signState}</button>
          <div className="form-help">
            <div className="remember">
              <input id="remember-me" type="checkbox" />
              <label htmlFor="remember-me">Ghi nhớ tôi</label>
            </div>
            <p>Bạn cần trợ giúp?</p>
          </div>
        </form>
        <div className="form-switch">
          {signState==="Đăng nhập"?
          <p>Bạn mới sử dụng Petflix? <span onClick={() =>{setSignState("Đăng ký")}}>Đăng ký ngay</span></p>:
          <p>Đã có tài khoản? <span onClick={() =>{setSignState("Đăng nhập")}}>Đăng nhập ngay</span></p>
        }
          
        </div>

      </div>
      
    </div>
  )
}

export default Login
 