import test from 'node:test'
import assert from 'node:assert/strict'
import {nearby,places,distance,routeUrl} from '../public/places.js'
const namba=[34.667,135.501]
test('nearby category, distance and exclusion',()=>{
 const list=nearby(namba,'카페',2,[])
 assert.ok(list.length>=3)
 assert.ok(list.every(p=>p.category==='카페'&&p.km<=2))
 assert.ok(list[0].km<=list[1].km)
 assert.ok(!nearby(namba,'카페',2,[list[0].name]).some(p=>p.name===list[0].name))
 assert.equal(distance(namba,namba),0)
 assert.equal(new Set(places.map(p=>p.name)).size,places.length)
})
test('transit deeplink keeps destination separate from query parameters',()=>{
 let url=new URL(routeUrl(namba,'A&B','transit'))
 assert.equal(url.searchParams.get('destination'),'A&B')
 assert.equal(url.searchParams.get('travelmode'),'transit')
})
