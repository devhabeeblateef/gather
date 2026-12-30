const test=require("node:test");
const assert=require("node:assert/strict");
const {generateAccessToken,verifyAccessToken}=require("../src/utils/jwt");

test("access token contains identity subject and account claim",()=>{
  process.env.JWT_ACCESS_SECRET="test-secret-that-is-long-enough";
  const token=generateAccessToken({identityId:42,accountId:7});
  const decoded=verifyAccessToken(token);
  assert.equal(decoded.sub,"42");
  assert.equal(decoded.accountId,7);
});
