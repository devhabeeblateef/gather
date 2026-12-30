require("dotenv").config();

const {loginUser} = require("../src/services/authService");

async function testLogin(){
    try{
        const result = await loginUser({
            email: "apitest@example.com",
            password: "StrongPassword123"
        });

        console.log("Login successful");
        console.log(result);
    }
    catch(error){
        console.error("Login failed", error.message); 
    }
    finally{
        process.exit();
    }
}

testLogin();