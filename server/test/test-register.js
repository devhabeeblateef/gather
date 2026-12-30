
require("dotenv").config();

const {registerUser} = require("../src/services/authService");
async function testRegister(){
    try{
        const result = await registerUser({
            displayName: "test user",
            email: "testtuser@gmail.com",
            password: "StrongPassword123"
        });

        console.log("Registration successful");
        console.log(result);
    }
    catch (error){
        console.error("Registration failed", error);
    }
    finally{
        process.exit();
    }
}

testRegister();