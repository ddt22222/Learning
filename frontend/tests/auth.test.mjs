import {test} from 'node:test';
import assert from 'node:assert/strict';
import {submitAuth} from '../authActions.ts';
const input={email:' learner@example.test ',password:'Valid-pass123!',confirmation:'Valid-pass123!',recoveryCode:'saved-code'};
function mockRequest(){const calls=[];const session={access_token:'test-token',expires_at:9999999999,user:{id:'owner-id',email:'learner@example.test'},recoveryCode:'new-code'};return {calls,session,request:async(...args)=>{calls.push(args);return session;}};}
test('registration rejects mismatching and oversized UTF-8 passwords before sending',async()=>{
  const {request,calls}=mockRequest();
  await assert.rejects(submitAuth(request,'register',{...input,confirmation:'Different123!'}),/chưa khớp/);
  await assert.rejects(submitAuth(request,'register',{...input,password:'語'.repeat(25),confirmation:'語'.repeat(25)}),/72 byte/);
  assert.equal(calls.length,0);
});
test('registration goes directly to the backend and returns the one-time recovery code',async()=>{
  const {request,calls,session}=mockRequest();
  assert.deepEqual(await submitAuth(request,'register',input),session);
  assert.deepEqual(calls,[['/auth/register',{email:'learner@example.test',password:input.password}]]);
});
test('login preserves password whitespace and does not send a recovery code',async()=>{
  const {request,calls}=mockRequest();
  await submitAuth(request,'login',{...input,password:' spaces matter '});
  assert.deepEqual(calls[0],['/auth/login',{email:'learner@example.test',password:' spaces matter '}]);
});
test('password recovery requires the saved code and never sends email',async()=>{
  const {request,calls}=mockRequest();
  await assert.rejects(submitAuth(request,'recover',{...input,recoveryCode:'  '}),/mã khôi phục/);
  assert.equal(calls.length,0);
  await submitAuth(request,'recover',input);
  assert.deepEqual(calls[0],['/auth/recover',{email:'learner@example.test',password:input.password,recoveryCode:'saved-code'}]);
});
test('backend failures propagate rather than claiming login succeeded',async()=>{
  await assert.rejects(submitAuth(async()=>{throw new Error('Email hoặc mật khẩu chưa đúng.');},'login',input),/chưa đúng/);
});
