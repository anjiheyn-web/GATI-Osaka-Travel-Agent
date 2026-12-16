import test from 'node:test'
import assert from 'node:assert/strict'
import {weatherSummary,due} from '../public/weather.js'
test('next 30 minutes only, missing observations never mean dry',()=>{
 const sample=a=>({current:{temperature_2m:0,time:'t'},minutely_15:{precipitation:a}})
 assert.equal(weatherSummary(sample([0,0,0,2])).rain,false)
 assert.equal(weatherSummary(sample([0,1,0,0])).rain,true)
 assert.throws(()=>weatherSummary(sample([null,null,null])))
})
test('cross midnight reminders',()=>{
 const e={date:'2027-01-01',time:'00:10'}
 assert.ok(due(e,'2026-12-31T23:50'))
 assert.ok(!due(e,'2027-01-01T00:11'))
 assert.ok(!due(e,'2026-12-31T22:00'))
})
