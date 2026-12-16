import test from 'node:test'
import assert from 'node:assert/strict'
import {dates,addEvent,nextEvent,jst} from '../public/trip.js'
test('JST date rolls over at UTC 15',()=>assert.equal(jst(new Date('2026-12-31T15:00Z')).slice(0,10),'2027-01-01'))
test('inclusive leap day, reject reversed dates',()=>{
 assert.deepEqual(dates('2028-02-28','2028-03-01'),['2028-02-28','2028-02-29','2028-03-01'])
 assert.throws(()=>dates('2028-03-01','2028-02-28'))
})
test('protect fixed times and return the next event',()=>{
 const trip={start:'2027-01-02',end:'2027-01-04',events:[]}
 const a={name:'우메다',date:trip.start,time:'13:30',until:'14:30',reserved:true}
 addEvent(trip,a)
 assert.throws(()=>addEvent(trip,{...a,date:'2027-01-01'}))
 assert.throws(()=>addEvent(trip,{...a,time:'14:00'}))
 assert.equal(nextEvent(trip,'2027-01-02T13:00').name,'우메다')
 assert.equal(nextEvent(trip,'2027-01-02T15:00'),undefined)
})
