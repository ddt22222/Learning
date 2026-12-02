import {test} from 'node:test';
import assert from 'node:assert/strict';
import {submitAuth} from '../authActions.ts';
const input={email:' learner@example.test ',password:'Valid-pass123!',confirmation:'Valid-pass123!',hasSession:true,redirectTo:'https://learning-five-rho.vercel.app'};
function mockClient(response={error:null,data:{session:null}}){
  const calls=[];
  const auth=Object.fromEntries(['signInWithPassword','signUp','resetPasswordForEmail','signInWithOtp','updateUser'].map(name=>[name,async(...args)=>{calls.push({name,args});return response;}]));
  return {client:{auth},calls};
}
test('password mismatch and short passwords stop before making a request',async()=>{
  const {client,calls}=mockClient();
  await assert.rejects(submitAuth(client,'register',{...input,confirmation:'Different123!'}),/chưa khớp/);
  await assert.rejects(submitAuth(client,'reset',{...input,password:'short',confirmation:'short'}),/8 ký tự/);
  assert.equal(calls.length,0);
});
test('expired recovery cannot update a password, valid recovery updates the existing user',async()=>{
  const {client,calls}=mockClient();
  await assert.rejects(submitAuth(client,'reset',{...input,hasSession:false}),/không còn hiệu lực/);
  assert.equal(calls.length,0);
  await submitAuth(client,'reset',input);
  assert.deepEqual(calls,[{name:'updateUser',args:[{password:input.password}]}]);
});
test('password login preserves the password exactly and normalizes email whitespace',async()=>{
  const {client,calls}=mockClient();
  await submitAuth(client,'login',{...input,password:' spaces matter '});
  assert.deepEqual(calls[0],{name:'signInWithPassword',args:[{email:'learner@example.test',password:' spaces matter '}]});
});
test('signup asks for email confirmation instead of claiming the user is signed in',async()=>{
  const {client,calls}=mockClient();
  const result=await submitAuth(client,'register',input);
  assert.equal(result.sent,true);assert.match(result.message,/xác nhận/);
  assert.equal(calls[0].args[0].options.emailRedirectTo,input.redirectTo);
});
test('forgot-password redirects home and does not reveal whether an account exists',async()=>{
  const {client,calls}=mockClient();
  const result=await submitAuth(client,'forgot',input);
  assert.match(result.message,/Nếu email này có tài khoản/);
  assert.deepEqual(calls[0],{name:'resetPasswordForEmail',args:['learner@example.test',{redirectTo:input.redirectTo}]});
});
test('legacy email-link login does not silently create new accounts',async()=>{
  const {client,calls}=mockClient();
  await submitAuth(client,'magic',input);
  assert.equal(calls[0].args[0].options.shouldCreateUser,false);
});
test('failed authentication propagates the provider error without claiming success',async()=>{
  const failure={code:'invalid_credentials'};
  const {client}=mockClient({error:failure});
  await assert.rejects(submitAuth(client,'login',input),e=>e===failure);
});
