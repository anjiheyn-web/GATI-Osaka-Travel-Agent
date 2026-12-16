import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'qa',workers:1,use:{baseURL:'http://127.0.0.1:3129',channel:process.env.CHROME_CHANNEL||'chrome',viewport:{width:1280,height:800}},
 webServer:{command:'node server.js',port:3129,env:{PORT:'3129',OPENAI_API_KEY:''}}
})
