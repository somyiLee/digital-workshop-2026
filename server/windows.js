'use strict'
// All state stays in this copy of the workshop. Never stop an existing server.
const {launch} = require('./main')
const fs = require('node:fs')
const path = require('node:path')
const {execFile} = require('node:child_process')
const {DatabaseSync} = require('node:sqlite')
const dir = path.resolve(__dirname, '../data')
const wifi = process.argv.includes('--lan')
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

function openHost(port) {
  const url = 'http://127.0.0.1:' + port + '/host'
  console.log('워크샵 v4.4 · 진행자 ' + url)
  if (process.platform === 'win32') {
    execFile(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'start', url], {windowsHide:true}, err => {
      if (err) console.log('브라우저에서 위 주소를 열어 주세요.')
    })
  }
}

async function start() {
  fs.mkdirSync(dir, {recursive:true})
  // SQLite releases the exclusive lock even if Terminal closes unexpectedly.
  const lock = new DatabaseSync(path.join(dir, 'launcher.sqlite'))
  const status = path.join(dir, 'launcher.json')
  try {
    lock.exec('BEGIN EXCLUSIVE')
  } catch (err) {
    lock.close()
    if (err.errcode !== 5) throw err
    for (let i = 0; i < 20; i++) {
      await wait(100)
      let current
      try { current = JSON.parse(fs.readFileSync(status,'utf8')) } catch { continue }
      if (!Number.isInteger(current.port) || current.port < 1024 || current.port > 65535) continue
      if (current.wifi !== wifi) throw Error('같은 폴더의 워크샵이 실행 중입니다. 접속 방식을 바꾸려면 기존 워크샵 터미널에서 Ctrl+C를 눌러 주세요.')
      try {
        const res = await fetch('http://127.0.0.1:' + current.port + '/workshop.js', {redirect:'error',signal:AbortSignal.timeout(700)})
        if (!res.ok || !(await res.text()).includes('v4.4')) continue
      } catch { continue }
      console.log('이미 실행 중인 워크샵을 엽니다.')
      openHost(current.port)
      return
    }
    throw Error('워크샵이 이미 시작 중입니다. 기존 워크샵 터미널의 진행자 주소를 확인해 주세요.')
  }
  // Keep the lock for the lifetime of the server.
  process.on('exit', () => lock.close())
  fs.writeFileSync(status, '{}')
  for (const port of [8788,8789,0]) {
    let app
    try {
      app = await launch({port, bind:wifi?'0.0.0.0':'127.0.0.1', cookiePrefix:'workshop_win44_',dbPath:path.join(dir,'workshop-v4.sqlite')})
    } catch (err) {
      if (port && err.code === 'EADDRINUSE') {
        console.log(port+'번 포트를 사용 중이어서 다른 포트에서 시작합니다.')
        continue
      }
      throw err
    }
    const actual = Number(new URL(app.origin).port)
    fs.writeFileSync(status,JSON.stringify({port:actual,wifi}))
    console.log('공용 화면 ' + app.origin + '/screen')
    console.log('참여 화면 ' + app.urls.map(url=>url+'/m').join('  '))
    openHost(actual)
    return
  }
}
start().catch(err=>{console.error(err.message); process.exit(1)})
