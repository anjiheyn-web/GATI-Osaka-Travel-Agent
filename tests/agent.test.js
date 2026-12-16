import test from 'node:test'
import assert from 'node:assert/strict'
import {respond} from '../public/guide.js'
import {askAI} from '../ai.js'
const state={events:[],saved:[],profile:{}}
test('region, intent and context',()=>{
 const r=respond('우메다 카페 추천',state,[34.667,135.501])
 assert.ok(r.items.length&&r.items[0].name.includes('우메다'))
 assert.ok(r.items.every(p=>p.category==='카페'))
 assert.equal(respond('오사카성 가는 법',state,[34,135]).destination,'오사카성')
 assert.match(respond('돼지고기가 들어가나요?',state,[34,135]).text,/豚肉/)
 assert.ok(respond('비 와 실내 추천',state,[34.667,135.501]).items.every(p=>!p.outdoor))
})
test('AI unavailable without key, image and reply contract',async()=>{
 await assert.rejects(askAI({question:'질문'},{}),/키/)
 await assert.rejects(askAI({question:'질문',image:'https://unknown.test/x'},{OPENAI_API_KEY:'test'}),/이미지/)
 const answer=await askAI({question:'일본어 번역',image:'data:image/png;base64,AAAA'},{OPENAI_API_KEY:'test'},async(url,opts)=>{
  const body=JSON.parse(opts.body)
  assert.equal(body.store,false)
  assert.equal(body.input[0].content[1].type,'input_image')
  return Response.json({output:[{content:[{type:'output_text',text:'번역 결과'}]}]})
 })
 assert.equal(answer,'번역 결과')
})
