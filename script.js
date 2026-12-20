// SkillForge application state and SPA engine
const $ = (selector, scope=document) => scope.querySelector(selector);
const $$ = (selector, scope=document) => [...scope.querySelectorAll(selector)];

let authClient=null, authSession=null, authMode='login';
let cloudSyncTimer=null, cloudSyncInProgress=false, cloudSyncStatus='local';
const defaultState = {
  xp:1240, streak:5, completedLessons:[], quizScores:{}, challengeCompleted:[],
  theme:'dark', notifications:true, username:'Alex Morgan', dailyClaimed:false,
  practiceCompleted:[], preferences:{reminders:true,weekly:true}
};
let state = loadState();

function loadState(){
  const key=authSession?.user?.id?`skillforge-state:${authSession.user.id}`:'skillforge-state';
  try { return {...defaultState, ...JSON.parse(localStorage.getItem(key)||'{}')}; }
  catch { return {...defaultState}; }
}
function saveState(){
  const key=authSession?.user?.id?`skillforge-state:${authSession.user.id}`:'skillforge-state';
  localStorage.setItem(key,JSON.stringify(state));
  updateChrome();
  if(authSession?.user) scheduleCloudSave();
}

async function syncProgressFromCloud(){
  if(!authClient||!authSession?.user)return;
  cloudSyncStatus='syncing';
  updateChrome();
  const userId=authSession.user.id;
  try{
    const {data,error}=await authClient.from('skillforge_progress')
      .select('state,updated_at')
      .eq('user_id',userId)
      .maybeSingle();
    if(error) throw error;

    if(data?.state){
      state={...defaultState,...data.state};
    }else{
      await saveProgressToCloud();
    }

    localStorage.setItem(`skillforge-state:${userId}`,JSON.stringify(state));
    cloudSyncStatus='synced';
  }catch(error){
    console.warn('SkillForge cloud sync unavailable:',error);
    cloudSyncStatus='local';
  }
  updateChrome();
  render();
}

function scheduleCloudSave(){
  clearTimeout(cloudSyncTimer);
  cloudSyncStatus='syncing';
  updateChrome();
  cloudSyncTimer=setTimeout(saveProgressToCloud,500);
}

async function saveProgressToCloud(){
  if(!authClient||!authSession?.user||cloudSyncInProgress)return;
  cloudSyncInProgress=true;
  try{
    const userId=authSession.user.id;
    const {error}=await authClient.from('skillforge_progress').upsert({
      user_id:userId,
      state,
      updated_at:new Date().toISOString()
    },{onConflict:'user_id'});
    if(error) throw error;
    localStorage.setItem(`skillforge-state:${userId}`,JSON.stringify(state));
    cloudSyncStatus='synced';
  }catch(error){
    console.warn('SkillForge could not save progress to the cloud:',error);
    cloudSyncStatus='local';
  }finally{
    cloudSyncInProgress=false;
    updateChrome();
  }
}

const skills = [
  {id:'html',name:'HTML',icon:'fa-brands fa-html5',color:'#ff765f',bg:'rgba(255,118,95,.12)',difficulty:'Beginner',lessons:6,description:'Structure accessible, semantic web pages from the ground up.'},
  {id:'css',name:'CSS',icon:'fa-brands fa-css3-alt',color:'#58aaff',bg:'rgba(88,170,255,.12)',difficulty:'Beginner',lessons:8,description:'Create responsive layouts and polished visual experiences.'},
  {id:'javascript',name:'JavaScript',icon:'fa-brands fa-js',color:'#f2c94c',bg:'rgba(242,201,76,.12)',difficulty:'Intermediate',lessons:10,description:'Make applications interactive with modern JavaScript.'},
  {id:'java',name:'Java',icon:'fa-brands fa-java',color:'#ff9d72',bg:'rgba(255,157,114,.12)',difficulty:'Intermediate',lessons:8,description:'Build reliable applications with object-oriented Java.'},
  {id:'php',name:'PHP',icon:'fa-brands fa-php',color:'#a6aaf2',bg:'rgba(166,170,242,.12)',difficulty:'Intermediate',lessons:7,description:'Create dynamic server-side applications and APIs.'},
  {id:'python',name:'Python',icon:'fa-brands fa-python',color:'#62c5a1',bg:'rgba(98,197,161,.12)',difficulty:'Beginner',lessons:9,description:'Learn readable syntax for automation, data and web development.'},
  {id:'networking',name:'Networking',icon:'fa-solid fa-network-wired',color:'#4ed5cf',bg:'rgba(78,213,207,.12)',difficulty:'Beginner',lessons:7,description:'Understand protocols, addressing and network infrastructure.'},
  {id:'cybersecurity',name:'Cybersecurity',icon:'fa-solid fa-shield-halved',color:'#b79cff',bg:'rgba(183,156,255,.12)',difficulty:'Intermediate',lessons:8,description:'Protect systems through secure design and threat awareness.'},
  {id:'database',name:'Database Management',icon:'fa-solid fa-database',color:'#67bdf9',bg:'rgba(103,189,249,.12)',difficulty:'Intermediate',lessons:8,description:'Model, query and manage relational data effectively.'},
  {id:'linux',name:'Linux',icon:'fa-brands fa-linux',color:'#ffd166',bg:'rgba(255,209,102,.12)',difficulty:'Beginner',lessons:7,description:'Navigate Linux, automate tasks and manage services.'}
];

const lessonTitles = {
  html:['Introduction to HTML','Document Structure','Text and Headings','Links and Images','Lists and Tables','Forms and Semantics'],
  css:['How CSS Works','Selectors and Cascade','The Box Model','Flexbox Layout','Grid Layout','Responsive Design','Colors and Typography','Transitions and Animation'],
  javascript:['JavaScript Basics','Variables and Types','Functions','Arrays and Objects','DOM Selection','DOM Events','Control Flow','Async JavaScript','Modern ES Modules','Debugging and Testing'],
  java:['Java Foundations','Variables and Types','Control Flow','Methods','Classes and Objects','Inheritance','Interfaces','Collections'],
  php:['PHP Setup','Syntax and Variables','Functions','Arrays','Forms','Sessions','Database Basics'],
  python:['Python Setup','Variables','Data Types','Functions','Lists and Dictionaries','Loops','Modules','Files','Error Handling'],
  networking:['Network Fundamentals','IP Addressing','Routers and Switches','TCP and UDP','DNS','HTTP and HTTPS','Network Troubleshooting'],
  cybersecurity:['Security Principles','Threats and Attacks','Authentication','Encryption','Network Security','Secure Applications','Incident Response','Security Frameworks'],
  database:['Database Fundamentals','ER Modeling','SQL Basics','Queries','Joins','Indexes','Transactions','Database Security'],
  linux:['Linux Overview','The Terminal','Files and Permissions','Processes','Package Management','Shell Scripts','Services and Logs']
};

const quizSets = {
  html:[
    {type:'mc',q:'Which HTML element represents the main heading of a page?',options:['<header>','<h1>','<main>','<title>'],answer:[1],why:'The h1 element defines the most important heading on the page.'},
    {type:'tf',q:'The <article> element is suitable for self-contained content such as a blog post.',options:['True','False'],answer:[0],why:'Article indicates independently distributable or reusable content.'},
    {type:'multi',q:'Select all semantic elements that describe page structure.',options:['<nav>','<main>','<div>','<footer>'],answer:[0,1,3],why:'Nav, main and footer communicate meaning; div is generic.'},
    {type:'mc',q:'Which attribute provides alternative text for an image?',options:['text','caption','alt','title'],answer:[2],why:'The alt attribute describes an image to assistive technology.'},
    {type:'tf',q:'HTML should be used to control visual styling whenever possible.',options:['True','False'],answer:[1],why:'HTML provides structure and meaning; CSS should control presentation.'}
  ],
  css:[
    {type:'mc',q:'Which property creates a flexible one-dimensional layout?',options:['grid','display:flex','position','float'],answer:[1],why:'Setting display to flex activates Flexbox layout.'},
    {type:'tf',q:'CSS Grid can place items in both rows and columns.',options:['True','False'],answer:[0],why:'CSS Grid is designed for two-dimensional layout.'},
    {type:'multi',q:'Which values change the CSS box model?',options:['padding','margin','border','color'],answer:[0,1,2],why:'Padding, margin and border are components of the box model.'},
    {type:'mc',q:'Which unit scales relative to the viewport width?',options:['px','em','vw','rem'],answer:[2],why:'A vw unit represents 1% of the viewport width.'},
    {type:'tf',q:'Media queries can apply styles based on screen size.',options:['True','False'],answer:[0],why:'Media queries enable responsive, viewport-aware styles.'}
  ],
  javascript:[
    {type:'mc',q:'Which keyword declares a block-scoped variable that may be reassigned?',options:['const','let','var','static'],answer:[1],why:'let declares a block-scoped variable whose value can change.'},
    {type:'tf',q:'Array methods like map return a new array.',options:['True','False'],answer:[0],why:'map creates a transformed copy and does not mutate the original array.'},
    {type:'multi',q:'Which expressions add a click handler to an element?',options:["addEventListener('click', fn)","onclick = fn","onmouseover(fn)","attachClick(fn)"],answer:[0,1],why:'Native DOM code supports addEventListener and the onclick property.'},
    {type:'mc',q:'Which syntax returns a rejected Promise asynchronously?',options:['throw Promise','reject()','Promise.reject()','async.reject()'],answer:[2],why:'Promise.reject() creates a Promise that is already rejected.'},
    {type:'tf',q:'Strict equality (===) compares value and type.',options:['True','False'],answer:[0],why:'=== does not perform type conversion before comparison.'}
  ]
};

const genericQuestionTemplates = [
  {type:'mc',q:'A good learning goal in this skill should be:',options:['Practical and measurable','Completely untested','Memorized only','Technology-independent'],answer:[0],why:'Practical goals help learners apply and verify their knowledge.'},
  {type:'tf',q:'Testing your knowledge improves retention and identifies gaps.',options:['True','False'],answer:[0],why:'Active recall and testing strengthen learning.'},
  {type:'multi',q:'Select examples of good professional practice.',options:['Document decisions','Test before deployment','Ignore failures','Review for security'],answer:[0,1,3],why:'Documentation, testing and review improve quality and security.'},
  {type:'mc',q:'What is the best first step when troubleshooting a technical issue?',options:['Remove all evidence','Observe and reproduce it','Rewrite everything','Guess randomly'],answer:[1],why:'Reproduction helps establish the symptoms and narrow the cause.'},
  {type:'tf',q:'Following a structured process makes complex problems easier to solve.',options:['True','False'],answer:[0],why:'A structured process adds repeatability and avoids skipped evidence.'}
];

const practiceChallenges = [
  {id:'html-card',language:'HTML',title:'Build a Profile Card',difficulty:'Beginner',xp:50,description:'Create a card with a heading, short introduction, and a list of two skills.',expected:'A centered profile card with heading and skills.',starter:'<main class="card">\n  <h1>Alex Morgan</h1>\n  <p>Frontend Developer</p>\n  <!-- Add a skills list here -->\n</main>',style:'body{font-family:Arial;background:#eef2ff;padding:40px}.card{max-width:320px;margin:auto;background:white;padding:24px;border-radius:16px;box-shadow:0 12px 30px #0002}',supported:true},
  {id:'css-grid',language:'CSS',title:'Responsive Card Grid',difficulty:'Beginner',xp:60,description:'Create a responsive grid of cards that wraps on smaller screens.',expected:'At least three cards arranged in a flexible grid.',starter:'<div class="grid">\n  <article>HTML</article>\n  <article>CSS</article>\n  <article>JavaScript</article>\n</div>',style:'body{margin:20px;font-family:Arial}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.grid article{padding:30px;background:#42d9d0;border-radius:10px}@media(max-width:600px){.grid{grid-template-columns:1fr}}',supported:true},
  {id:'js-counter',language:'JavaScript',title:'Interactive Counter',difficulty:'Intermediate',xp:80,description:'Build a counter with increment, decrement and reset buttons.',expected:'Buttons update the visible count and never produce negative values.',starter:'<h1 id="count">0</h1>\n<button id="down">−</button>\n<button id="reset">Reset</button>\n<button id="up">+</button>\n<script>\nlet count = 0;\n// Add event listeners and update the count\n</script>',style:'body{text-align:center;font-family:Arial;padding-top:60px}h1{font-size:64px}button{padding:12px 16px;margin:4px}',supported:true},
  {id:'java-classes',language:'Java',title:'Student Class',difficulty:'Intermediate',xp:100,description:'Create a Student class with name and grade fields, constructor, and a method to determine if it passed.',expected:'A Java class demonstrating encapsulation and methods.',starter:'public class Student {\n  // Add fields, constructor, and pass method\n}',supported:false},
  {id:'python-sorting',language:'Python',title:'List Processor',difficulty:'Beginner',xp:90,description:'Write a function that removes duplicates and sorts a list of numbers.',expected:'A function named clean_numbers(numbers).',starter:'def clean_numbers(numbers):\n    # Add your solution here\n    pass',supported:false}
];

const achievements = [
  {id:'first',name:'First Lesson',desc:'Complete your first lesson',icon:'fa-solid fa-seedling',check:s=>s.completedLessons.length>=1},
  {id:'quiz',name:'Quiz Master',desc:'Score 80% or higher on a quiz',icon:'fa-solid fa-crown',check:s=>Object.values(s.quizScores).some(v=>v.score/v.total>=.8)},
  {id:'streak',name:'Seven-Day Streak',desc:'Learn for 7 consecutive days',icon:'fa-solid fa-fire',check:s=>s.streak>=7},
  {id:'html',name:'HTML Beginner',desc:'Complete the HTML learning path',icon:'fa-brands fa-html5',check:s=>lessonIds('html').every(id=>s.completedLessons.includes(id))},
  {id:'javascript',name:'JavaScript Explorer',desc:'Complete 5 JavaScript lessons',icon:'fa-brands fa-js',check:s=>(lessonIds('javascript').filter(id=>s.completedLessons.includes(id)).length>=5)},
  {id:'coding',name:'Coding Champion',desc:'Complete 3 coding challenges',icon:'fa-solid fa-code',check:s=>s.practiceCompleted.length>=3}
];

function lessonIds(skillId){ return (lessonTitles[skillId]||[]).map((_,i)=>`${skillId}-${i}`); }
function skillProgress(skillId){ const ids=lessonIds(skillId); return ids.length ? Math.round(ids.filter(id=>state.completedLessons.includes(id)).length/ids.length*100) : 0; }
function levelForXp(xp){ return Math.floor(xp/500)+1; }

function routeName(){ const hash=location.hash.replace('#','')||'dashboard'; return hash.split('/')[0]; }
function navigate(route){ location.hash=route; }
function updateChrome(){
  document.body.classList.toggle('light',state.theme==='light');
  $('#theme-toggle').innerHTML=`<i class="fa-solid ${state.theme==='light'?'fa-sun':'fa-moon'}"></i>`;
  const accountName=authSession?.user?.user_metadata?.full_name||authSession?.user?.email?.split('@')[0];
  $('#top-name').textContent=accountName||'Log in';
  $('#top-account-caption').textContent=!authSession?.user?'Save your learning':
    cloudSyncStatus==='syncing'?'Syncing progress...':
    cloudSyncStatus==='synced'?'Progress synced':
    'Local progress only';
  $('.profile-chip .avatar').textContent=accountName?initials(accountName):'?';
  const level=levelForXp(state.xp); $('#sidebar-level').textContent=level;
  $('#sidebar-xp').textContent=`${state.xp.toLocaleString()} XP`;
  $('#sidebar-progress').style.width=`${(state.xp%500)/5}%`;
  $$('.nav-item').forEach(a=>a.classList.toggle('active',a.dataset.route===routeName()));
}

function render(){
  updateChrome();
  const parts=location.hash.replace('#','').split('/');
  const route=parts[0]||'dashboard';
  const map={dashboard:renderDashboard,explore:renderExplore,learning:renderLearning,quizzes:renderQuizzes,practice:renderPractice,challenges:renderChallenges,achievements:renderAchievements,profile:renderProfile,settings:renderSettings};
  (map[route]||renderDashboard)(parts);
  window.scrollTo({top:0,behavior:'smooth'});
}

function renderDashboard(){
  const level=levelForXp(state.xp); const avg=averageQuiz();
  const completed=state.completedLessons.length;
  const accountName=authSession?.user?.user_metadata?.full_name||authSession?.user?.email?.split('@')[0];
  const greeting=accountName?`Welcome back, ${escapeHtml(accountName.split(/[\s._-]+/)[0])}`:'Welcome to SkillForge';
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Learning dashboard</div><h1>${greeting} <span>👋</span></h1><p>${authSession?.user?'Ready to continue your learning journey?':'Create an account or log in to save your progress.'}</p></div><button class="primary-btn" data-go="explore"><i class="fa-solid fa-plus"></i>&nbsp; Explore courses</button></div>
  <div class="stats-grid">
    ${statCard('Total XP',state.xp.toLocaleString(),'cyan-bg','fa-solid fa-bolt','XP earned')}
    ${statCard('Learning Level',level,'purple-bg','fa-solid fa-layer-group',`${500-(state.xp%500)} XP to level ${level+1}`)}
    ${statCard('Day Streak',state.streak,'yellow-bg','fa-solid fa-fire',state.streak?'Keep it going!':'Start today')}
    ${statCard('Lessons Done',completed,'blue-bg','fa-solid fa-circle-check',completed?'Great progress':'Take your first lesson')}
  </div>
  <div class="dashboard-grid"><div class="main-column">
    ${continueCard()}
    <div class="card"><div class="card-header"><h3>Recommended for you</h3><button class="text-btn" data-go="explore">View all</button></div><div class="recommended-grid">${['javascript','python','networking'].map(id=>miniCourse(skills.find(s=>s.id===id))).join('')}</div></div>
  </div><div class="side-column">
    <div class="card challenge-card"><div class="challenge-top"><div class="challenge-icon"><i class="fa-solid fa-bolt"></i></div><span class="xp-badge">+80 XP</span></div><h3>Today's JavaScript Challenge</h3><p>Write a function that reverses a string without using <code>.reverse()</code>.</p><button class="primary-btn" data-go="practice/js-counter">Start challenge</button></div>
    <div class="card"><div class="card-header"><h3>Recent achievements</h3><button class="text-btn" data-go="achievements">View all</button></div><div class="achievement-list">${recentAchievements()}</div></div>
  </div></div>`;
}
function statCard(label,value,bg,icon,meta){return `<div class="card stat-card"><div><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-meta">${meta}</div></div><div class="stat-icon ${bg}"><i class="${icon}"></i></div></div>`}
function continueCard(){ const skill=skills.find(s=>state.completedLessons.some(id=>id.startsWith(s.id+'-')))||skills[0]; const progress=skillProgress(skill.id); const next=Math.max(0,(lessonTitles[skill.id].findIndex((_,i)=>!state.completedLessons.includes(`${skill.id}-${i}`)))); return `<div class="card continue-card"><div class="card-header"><h3>Continue learning</h3><span class="difficulty beginner">${skill.difficulty}</span></div><div class="continue-body"><div class="course-art art-${skill.id==='javascript'?'js':skill.id}"><i class="${skill.icon}"></i></div><div class="continue-copy"><small>${skill.name} · Lesson ${next+1} of ${skill.lessons}</small><h2>${lessonTitles[skill.id][next]||'Course completed!'}</h2><div class="lesson-progress-row"><span>Course progress</span><b>${progress}%</b></div><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div><div style="margin-top:16px"><button class="primary-btn" data-skill="${skill.id}" data-learn="${next}">${progress?'Continue lesson':'Start learning'} &nbsp;<i class="fa-solid fa-arrow-right"></i></button></div></div></div></div>`}
function miniCourse(s){return `<div class="mini-course" data-skill="${s.id}"><div class="mini-art" style="background:${s.bg};color:${s.color}"><i class="${s.icon}"></i></div><h4>${s.name}</h4><p>${s.difficulty} · ${s.lessons} lessons</p></div>`}
function recentAchievements(){ const unlocked=achievements.filter(a=>a.check(state)); const shown=unlocked.length?unlocked.slice(-3):[achievements[0]]; return shown.map(a=>`<div class="achievement-row ${a.check(state)?'':'locked'}"><div class="achievement-badge"><i class="${a.icon}"></i></div><div><strong>${a.name}</strong><small>${a.check(state)?'Unlocked':'Locked'}</small></div></div>`).join('') }

function renderExplore(){
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Skill catalog</div><h1>Explore Skills</h1><p>Choose a learning path and build in-demand technical skills.</p></div></div><div class="skill-toolbar"><input class="skill-search" id="skill-search" placeholder="Search skills..."><select class="filter-select" id="difficulty-filter"><option value="all">All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div><div class="skills-grid" id="skills-grid"></div>`;
  const draw=()=>{ const q=$('#skill-search').value.toLowerCase(); const level=$('#difficulty-filter').value; const list=skills.filter(s=>(s.name+' '+s.description).toLowerCase().includes(q)&&(level==='all'||s.difficulty===level)); $('#skills-grid').innerHTML=list.length?list.map(s=>`<div class="card skill-card"><div class="skill-top"><div class="skill-icon" style="background:${s.bg};color:${s.color}"><i class="${s.icon}"></i></div><span class="difficulty ${s.difficulty.toLowerCase()}">${s.difficulty}</span></div><h3>${s.name}</h3><p>${s.description}</p><div class="level-pills"><span>Beginner</span><span>Intermediate</span><span>Advanced</span></div><div class="skill-progress"><span>${s.lessons} lessons</span><b>${skillProgress(s.id)}%</b></div><div class="progress-track"><div class="progress-fill" style="width:${skillProgress(s.id)}%"></div></div><button class="secondary-btn" data-skill="${s.id}" data-learn="0">${skillProgress(s.id)?'Continue learning':'Start learning'} &nbsp;<i class="fa-solid fa-arrow-right"></i></button></div>`).join(''):`<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i><p>No skills match this search.</p></div>`};
  $('#skill-search').addEventListener('input',draw); $('#difficulty-filter').addEventListener('change',draw); draw();
}

function renderLearning(parts){
  const skillId=parts[1]||skills.find(s=>skillProgress(s.id)>0)?.id||'html';
  renderLesson(skillId,Number(parts[2]||0));
}
function renderLesson(skillId,index){
  const skill=skills.find(s=>s.id===skillId)||skills[0]; const titles=lessonTitles[skill.id]; index=Math.max(0,Math.min(index,titles.length-1));
  const completed=state.completedLessons.includes(`${skill.id}-${index}`);
  $('#view').innerHTML=`<div class="lesson-layout"><aside class="card lesson-sidebar"><div class="card-header"><h3>${skill.name} Path</h3><b style="color:${skill.color}">${skillProgress(skill.id)}%</b></div><div class="lesson-list">${titles.map((t,i)=>`<button class="lesson-list-item ${i===index?'active':''} ${state.completedLessons.includes(`${skill.id}-${i}`)?'complete':''}" data-lesson-index="${i}" data-skill="${skill.id}"><span class="lesson-number">${state.completedLessons.includes(`${skill.id}-${i}`)?'✓':i+1}</span><span>${t}</span></button>`).join('')}</div></aside><article class="card lesson-content">${lessonContent(skill,index)}<div class="lesson-nav"><button class="secondary-btn" ${index===0?'disabled':''} data-skill="${skill.id}" data-learn="${index-1}"><i class="fa-solid fa-arrow-left"></i>&nbsp; Previous</button><button class="primary-btn" id="complete-lesson" data-skill="${skill.id}" data-index="${index}">${completed?'Completed':'Mark as completed'} &nbsp;<i class="fa-solid fa-check"></i></button><button class="secondary-btn" ${index===titles.length-1?'disabled':''} data-skill="${skill.id}" data-learn="${index+1}">Next &nbsp;<i class="fa-solid fa-arrow-right"></i></button></div></article></div>`;
}
function lessonContent(skill,index){
  const title=lessonTitles[skill.id][index]; const codeSamples={html:'<header>\n  <h1>Welcome</h1>\n</header>\n<main>\n  <p>A semantic page structure.</p>\n</main>',css:'button {\n  display: inline-flex;\n  padding: 12px 18px;\n  border-radius: 8px;\n}',javascript:'const user = { name: "Alex", role: "developer" };\nconsole.log(`Hello, ${user.name}`);',python:'def greet(name):\n    return f"Hello, {name}!"',java:'public class Hello {\n  public static void main(String[] args) {\n    System.out.println("Hello!");\n  }\n}',networking:'Host: 192.168.1.20\nSubnet: 255.255.255.0\nGateway: 192.168.1.1'};
  const guidance={
    html:{focus:'HTML gives content meaning and structure. Elements such as headings, links, forms, and landmarks tell browsers and assistive technologies how parts of a page relate to one another.',check:'Use the element that best describes the content, keep headings in a logical order, and verify that links and form controls have clear names. Semantic markup is easier to maintain than a page built from generic containers.',project:'Create a one-page personal profile with a biography, a list of skills, contact links, and a semantic page structure.'},
    css:{focus:'CSS turns structured content into a readable interface. Rules are applied through selectors and the cascade, while layout tools such as Flexbox and Grid help arrange content across different screen sizes.',check:'Change one rule at a time and inspect the result in both a narrow and a wide viewport. Pay attention to spacing, contrast, and whether the layout still works when text wraps or content grows.',project:'Design a responsive course landing page with a navigation bar, a hero area, and a grid of lesson cards.'},
    javascript:{focus:'JavaScript adds behavior to a page by working with values, functions, browser events, and the DOM. Breaking a feature into small functions makes its inputs, decisions, and results easier to reason about.',check:'Try the behavior with normal, empty, and unexpected inputs. Use the browser console to inspect values and errors, and keep data changes separate from the code that updates the interface.',project:'Build a small task tracker that lets a user add, complete, filter, and remove tasks.'},
    java:{focus:'Java uses classes, methods, and types to organize application behavior. A clear design gives each class a focused responsibility and makes it easier to validate data and reuse logic.',check:'Trace how data moves through constructors and methods. Test both a typical case and a boundary case, and use access modifiers to expose only the operations other parts of the program need.',project:'Create a command-line student gradebook that stores student records and calculates a class average.'},
    php:{focus:'PHP commonly handles server-side logic such as processing requests, validating submitted data, and preparing responses. Keeping input validation and application logic explicit helps make behavior predictable.',check:'Validate data on the server even when the browser also checks it. Handle missing or invalid values deliberately, and avoid displaying untrusted input without appropriate escaping.',project:'Build a simple feedback form that validates submissions and displays a safe confirmation page.'},
    python:{focus:'Python emphasizes readable code and useful built-in data structures. Functions, collections, and modules help turn a one-off script into a small program that can be understood and extended.',check:'Give variables and functions descriptive names, test a few representative inputs, and handle errors close to where they can occur. Small examples are easier to debug than a large block of code.',project:'Create a command-line reading log that records books, tracks status, and summarizes completed titles.'},
    networking:{focus:'Networking describes how devices identify one another and exchange data using layered protocols. Addressing, routing, and name resolution each solve a different part of delivering information to the right destination.',check:'Draw the path a request takes and label the device or protocol responsible at each step. When diagnosing a connection, check one layer at a time and record what works and what does not.',project:'Draw and document a small home or classroom network, including devices, IP ranges, gateway, and DNS lookup flow.'},
    cybersecurity:{focus:'Cybersecurity reduces risk by protecting systems, data, and accounts. Strong security combines prevention, detection, and recovery, with controls chosen to address specific threats and protect legitimate users.',check:'Start with the asset and threat being considered, then explain how a safeguard reduces likelihood or impact. Practice only in systems you own or have explicit permission to assess.',project:'Create a personal security checklist that maps common account risks to practical safeguards such as multifactor authentication and recovery planning.'},
    database:{focus:'A database organizes information so applications can store, retrieve, and update it consistently. Thoughtful tables, relationships, and constraints reduce duplication and help preserve data quality.',check:'Write down the entities and relationships before designing tables. Test queries with empty, duplicate, and related records, and grant only the database access the application actually needs.',project:'Design a small library catalog database with books, authors, borrowers, and example queries for availability.'},
    linux:{focus:'Linux provides tools for working with files, processes, users, and services. The command line is especially effective when commands are used deliberately and their effects are understood before changes are made.',check:'Read command options and confirm the current directory and target before modifying files or services. Prefer small, reversible steps, and inspect output or logs to confirm what happened.',project:'Set up a local project workspace with organized folders, a short shell script, and notes explaining how to inspect its files and processes.'}
  };
  const lessonGuide=guidance[skill.id]||guidance.html;
  const code=codeSamples[skill.id]||`// ${title}\n// Use the concepts below in a small practical exercise.`;
  return `<div class="eyebrow">${skill.name} · Lesson ${index+1}</div><h1>${title}</h1><div class="objectives"><b>Learning objectives</b><ul><li>Understand the core purpose of ${title.toLowerCase()}.</li><li>Recognize where the concept fits in a real project.</li><li>Apply the concept in a focused example and check the result.</li></ul></div><h3>Core explanation</h3><p>${title} is a foundational topic in ${skill.name}. Begin by asking what problem it solves and what would be harder without it. Understanding that purpose helps you choose the right technique instead of applying syntax by habit.</p><p>${lessonGuide.focus}</p><h3>How to apply it</h3><p>${lessonGuide.check} For this lesson, focus specifically on <b>${title}</b>: connect the idea to a concrete example, predict what should happen, then compare your prediction with the result. If the result differs, inspect one small part at a time and revise your understanding.</p><p>This habit is useful beyond this single topic. It helps you explain your decisions, spot mistakes earlier, and combine new concepts with the skills covered in the rest of the ${skill.name} path.</p><h3>Practical example</h3><p>Read the sample and identify which part demonstrates the main idea. Try changing one value or element, then describe how that change affects the result.</p><pre><code>${escapeHtml(code)}</code></pre><h3>Important note</h3><div class="note"><i class="fa-solid fa-lightbulb"></i>&nbsp; Keep experiments small, test each change, and explain the result in your own words. For networking or security topics, use only systems and data you own or are authorized to work with.</div><section class="project-idea"><div class="project-idea-icon"><i class="fa-solid fa-lightbulb"></i></div><div><div class="eyebrow">Project idea</div><h3>Put this lesson into practice</h3><p>${lessonGuide.project} Use the ${title.toLowerCase()} concept as one part of your solution, then write a short note describing what you learned.</p></div></section>`;
}

function renderQuizzes(parts){
  if(parts[1]) return renderQuiz(parts[1]);
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Knowledge checks</div><h1>Quizzes</h1><p>Test what you learned and earn XP for strong results.</p></div></div><div class="skills-grid">${skills.map(s=>{const result=state.quizScores[s.id];return `<div class="card skill-card"><div class="skill-top"><div class="skill-icon" style="background:${s.bg};color:${s.color}"><i class="${s.icon}"></i></div><span class="difficulty ${result?'beginner':'intermediate'}">${result?'Completed':'5 questions'}</span></div><h3>${s.name} Quiz</h3><p>${result?`Best score: ${Math.round(result.score/result.total*100)}%`:'Multiple choice, true/false and multiple-answer questions.'}</p><button class="secondary-btn" data-quiz="${s.id}">${result?'Retake quiz':'Start quiz'} &nbsp;<i class="fa-solid fa-arrow-right"></i></button></div>`}).join('')}</div>`;
}
let activeQuiz=null, quizAnswers=[], quizIndex=0, quizSubmitted=false, quizCorrectCount=0;
function renderQuiz(skillId){
  const skill=skills.find(s=>s.id===skillId)||skills[0];
  activeQuiz=quizSets[skillId]||genericQuestionTemplates; quizAnswers=[]; quizIndex=0; quizSubmitted=false; quizCorrectCount=0;
  drawQuiz(skill);
}
function drawQuiz(skill){
  const q=activeQuiz[quizIndex];
  $('#view').innerHTML=`<div class="quiz-wrap"><div class="page-head"><div><div class="eyebrow">${skill.name} Quiz</div><h1>Knowledge Check</h1></div><button class="secondary-btn" data-go="quizzes">Exit quiz</button></div><div class="quiz-progress-head"><span>Question ${quizIndex+1} of ${activeQuiz.length}</span><b>${Math.round((quizIndex/activeQuiz.length)*100)}% complete</b></div><div class="progress-track" style="margin-bottom:14px"><div class="progress-fill" style="width:${((quizIndex+1)/activeQuiz.length)*100}%"></div></div><div class="card quiz-card"><div class="question-meta"><span class="difficulty ${q.type==='multi'?'intermediate':'beginner'}">${q.type==='multi'?'Multiple answers':q.type==='tf'?'True / false':'Multiple choice'}</span></div><h2 style="margin:16px 0">${q.q}</h2><div class="answer-grid">${q.options.map((o,i)=>`<button class="answer-option ${quizAnswers.includes(i)?'selected':''}" data-answer="${i}">${q.type==='multi'?`<input type="checkbox" ${quizAnswers.includes(i)?'checked':''}>&nbsp; `:''}${o}</button>`).join('')}</div><div id="quiz-feedback"></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button class="primary-btn" id="submit-answer" ${quizAnswers.length?'':'disabled'}>${quizIndex===activeQuiz.length-1?'Submit quiz':'Submit answer'}</button></div></div></div>`;
}
function submitQuizAnswer(skill){
  const q=activeQuiz[quizIndex]; const correct=q.answer.slice().sort().join(',')===quizAnswers.slice().sort().join(',');
  $$('.answer-option').forEach((el,i)=>{ if(q.answer.includes(i)) el.classList.add('correct'); else if(quizAnswers.includes(i)) el.classList.add('incorrect'); el.disabled=true; });
  $('#quiz-feedback').innerHTML=`<div class="feedback ${correct?'correct':'incorrect'}"><b>${correct?'Correct!':'Not quite.'}</b><p>${q.why}</p></div>`;
  $('#submit-answer').textContent=quizIndex===activeQuiz.length-1?'See results':'Next question';
  quizSubmitted=true; quizAnswers.correct=correct;
}
function finishQuiz(skill){
  const result={score:quizCorrectCount,total:activeQuiz.length};
  const old=state.quizScores[skill.id]; if(!old||result.score/(result.total||1)>old.score/(old.total||1)) state.quizScores[skill.id]=result;
  const xpEarned=Math.round(result.score/result.total*100);
  state.xp+=xpEarned;
  saveState();
  const percentage=Math.round(result.score/result.total*100);
  $('#view').innerHTML=`<div class="quiz-wrap"><div class="card quiz-result"><div class="eyebrow">Quiz complete</div><h1>${skill.name} Results</h1><div class="result-ring" style="--score:${percentage*3.6}deg">${percentage}%</div><p>You answered <b>${result.score}</b> of <b>${result.total}</b> questions correctly.</p><div style="display:flex;gap:8px;justify-content:center;margin-top:18px"><button class="secondary-btn" data-go="quizzes">Back to quizzes</button><button class="primary-btn" data-quiz="${skill.id}">Retake quiz</button></div></div></div>`; toast(`+${xpEarned} XP awarded`,'success');
}

function renderPractice(parts){
  const id=(parts[1]||practiceChallenges[0].id); const ch=practiceChallenges.find(c=>c.id===id)||practiceChallenges[0];
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Coding lab</div><h1>Coding Practice</h1><p>Build, run and verify real coding challenges.</p></div></div><div class="practice-layout"><aside class="card"><div class="card-header"><h3>Challenges</h3></div><div class="challenge-list">${practiceChallenges.map(c=>`<button class="challenge-item ${c.id===ch.id?'active':''} ${c.supported?'':'coming-soon'}" data-practice="${c.id}"><b>${c.title}</b><small>${c.language} · ${c.difficulty} · ${c.xp} XP</small></button>`).join('')}</div></aside><section class="card"><div class="challenge-meta"><h2>${ch.title}</h2><p>${ch.description}</p><p><b>Expected:</b> ${ch.expected}</p><button class="primary-btn" id="complete-challenge" ${state.practiceCompleted.includes(ch.id)?'disabled':''}>${state.practiceCompleted.includes(ch.id)?'Challenge completed':'Mark challenge complete'} &nbsp;<i class="fa-solid fa-check"></i></button></div>${renderEditor(ch)}</section></div>`;
  if(ch.supported) setupPreview(ch);
}
function renderEditor(ch){
  if(!ch.supported) return `<div class="unsupported"><div><i class="fa-solid fa-hourglass-half" style="font-size:28px;color:var(--purple)"></i><h3>Execution coming soon</h3><p>${ch.language} execution requires a server-side engine. This challenge is prepared as a frontend demonstration, and its starter code is available below.</p><pre style="text-align:left"><code>${escapeHtml(ch.starter)}</code></pre></div></div>`;
  return `<div class="editor-layout"><div class="editor-pane"><div class="editor-toolbar"><b>${ch.language} Editor</b><div><button class="text-btn" id="run-code">Run code <i class="fa-solid fa-play"></i></button></div></div><textarea class="code-editor" id="code-editor" spellcheck="false">${escapeHtml(ch.starter)}</textarea></div><div><div class="editor-toolbar"><b>Preview</b><span class="difficulty beginner">Live</span></div><iframe class="preview-frame" id="preview" title="Code preview"></iframe></div></div>`;
}
function setupPreview(ch){ const run=()=>{const code=$('#code-editor').value; const doc=`<!DOCTYPE html><html><head><style>${ch.style||''}</style></head><body>${code}</body></html>`; $('#preview').srcdoc=doc}; $('#run-code').addEventListener('click',()=>{run();toast('Challenge code executed in the browser','success')}); run(); }

function renderChallenges(){
  const claimed=state.dailyClaimed;
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Daily objective</div><h1>Daily Challenges</h1><p>A short task to keep your momentum strong.</p></div></div><div class="dashboard-grid"><div class="card challenge-card"><div class="challenge-top"><div class="challenge-icon"><i class="fa-solid fa-bolt"></i></div><span class="xp-badge">+80 XP</span></div><h2 style="margin-top:20px">Reverse a String</h2><p>Write a JavaScript function called <code>reverseString(value)</code> that returns the characters in reverse order.</p><pre><code>function reverseString(value) {\n  // Your solution here\n}</code></pre><button class="primary-btn" id="claim-daily" ${claimed?'disabled':''}>${claimed?'Challenge claimed':'Complete & claim 80 XP'}</button></div><div class="card"><div class="card-header"><h3>Challenge streak</h3></div><div style="padding:20px;text-align:center"><div style="font:800 42px 'Manrope';color:var(--yellow)">${state.streak}</div><p style="color:var(--muted)">days in a row</p></div></div></div>`;
}

function renderAchievements(){
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Your milestones</div><h1>Achievements</h1><p>${achievements.filter(a=>a.check(state)).length} of ${achievements.length} unlocked</p></div></div><div class="achievement-grid">${achievements.map(a=>`<div class="card achievement-card ${a.check(state)?'':'locked'}"><div class="badge-large"><i class="${a.icon}"></i></div><h3>${a.name}</h3><p>${a.desc}</p><span class="difficulty ${a.check(state)?'beginner':'intermediate'}">${a.check(state)?'Unlocked':'Locked'}</span></div>`).join('')}</div>`;
}

function renderProfile(){
  const accountControl=authSession?'<button class="secondary-btn" id="sign-out">Log out</button>':'<button class="primary-btn" data-auth-open>Log in to an account</button>';
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Learner identity</div><h1>Profile</h1></div>${accountControl}</div><div class="profile-layout"><div class="card profile-card"><div class="big-avatar">${initials(state.username)}</div><h2>${escapeHtml(state.username)}</h2><p>Frontend learner · Level ${levelForXp(state.xp)}</p><div class="profile-stats"><div><b>${state.xp}</b><small>Total XP</small></div><div><b>${state.completedLessons.length}</b><small>Lessons</small></div><div><b>${Object.keys(state.quizScores).length}</b><small>Quizzes</small></div></div></div><div class="card settings-card"><div class="card-header" style="margin:-22px -22px 10px"><h3>Learning statistics</h3></div>${statLine('Overall learning progress',Math.round(state.completedLessons.length/77*100)+'%')}${statLine('Quiz average',averageQuiz()+'%')}${statLine('Coding challenges',state.practiceCompleted.length)}${statLine('Current streak',state.streak+' days')}<h3 style="margin-top:24px">Achievements</h3><div style="display:flex;gap:8px;flex-wrap:wrap">${achievements.filter(a=>a.check(state)).map(a=>`<span class="difficulty beginner"><i class="${a.icon}"></i> ${a.name}</span>`).join('')||'<p style="color:var(--muted)">Complete a lesson to unlock an achievement.</p>'}</div></div></div>`;
}

function showAuthMessage(message,isError=false){const el=$('#auth-message');el.textContent=message;el.classList.toggle('is-error',isError)}
function setAuthMode(mode){
  authMode=mode;
  const signup=mode==='signup';
  const update=mode==='update';
  $('#auth-title').textContent=update?'Choose a new password':signup?'Create your account':'Welcome back';
  $('#auth-intro').textContent=update?'Enter a new password for your account.':signup?'Create an account to keep your learning progress separate.':'Log in to your account to continue.';
  $('#auth-submit').textContent=update?'Update password':signup?'Create account':'Log in';
  $('#auth-switch-prompt').hidden=update;$('#auth-switch').hidden=update;
  $('#auth-switch-prompt').textContent=signup?'Already have an account?':'New to SkillForge?';
  $('#auth-switch').textContent=signup?'Log in':'Create an account';
  $('#auth-password').autocomplete=signup||update?'new-password':'current-password';
  $('#auth-reset').hidden=signup||update;
  showAuthMessage('');
}
function openAuth(){
  if(authSession){navigate('profile');return}
  setAuthMode('login');$('#auth-backdrop').hidden=false;$('#auth-backdrop').classList.add('show');
  if(!authClient) showAuthMessage('Authentication is not configured yet. Add your Supabase project URL and publishable key in auth-config.js.',true);
  else setTimeout(()=>$('#auth-email').focus(),0);
}
function closeAuth(){$('#auth-backdrop').classList.remove('show');$('#auth-backdrop').hidden=true}
function setupAuth(){
  const config=window.SKILLFORGE_SUPABASE_CONFIG;
  if(window.supabase&&config?.url&&config?.anonKey) authClient=window.supabase.createClient(config.url,config.anonKey);
  if(authClient){
    authClient.auth.getSession().then(({data,error})=>{
      if(error){console.warn('Could not restore SkillForge session:',error);return}
      applyAuthSession(data.session);
    });
    authClient.auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY'){
        authSession=session;setAuthMode('update');$('#auth-backdrop').hidden=false;$('#auth-backdrop').classList.add('show');
      }else applyAuthSession(session);
    });
  }
  $('#auth-close').addEventListener('click',closeAuth);
  $('#auth-backdrop').addEventListener('click',e=>{if(e.target.id==='auth-backdrop')closeAuth()});
  $('#auth-switch').addEventListener('click',()=>setAuthMode(authMode==='login'?'signup':'login'));
  $('#auth-form').addEventListener('submit',async e=>{
    e.preventDefault();
    if(!authClient){showAuthMessage('Set the Supabase project URL and publishable key in auth-config.js first.',true);return}
    const email=$('#auth-email').value.trim(),password=$('#auth-password').value;
    const submit=$('#auth-submit');submit.disabled=true;submit.textContent=authMode==='signup'?'Creating account…':'Logging in…';showAuthMessage('');
    try{
      if(authMode==='signup'){
        const {data,error}=await authClient.auth.signUp({email,password});
        if(error) throw error;
        if(data.session){applyAuthSession(data.session);closeAuth()} else showAuthMessage('Account created. Check your email for a confirmation link, then log in.');
      }else if(authMode==='update'){
        const {error}=await authClient.auth.updateUser({password});
        if(error) throw error;
        closeAuth();toast('Password updated successfully','success');
      }else{
        const {data,error}=await authClient.auth.signInWithPassword({email,password});
        if(error) throw error;
        applyAuthSession(data.session);
        closeAuth();toast('Logged in successfully','success');
      }
    }catch(error){showAuthMessage(error.message||'Unable to authenticate. Please try again.',true)}
    finally{submit.disabled=false;submit.textContent=authMode==='update'?'Update password':authMode==='signup'?'Create account':'Log in'}
  });
  $('#auth-reset').addEventListener('click',async()=>{
    if(!authClient){showAuthMessage('Set up Supabase in auth-config.js before requesting a reset email.',true);return}
    const email=$('#auth-email').value.trim();
    if(!email){showAuthMessage('Enter your email address first.',true);$('#auth-email').focus();return}
    const {error}=await authClient.auth.resetPasswordForEmail(email,{redirectTo:window.location.href.split('#')[0]});
    showAuthMessage(error?.message||'If an account exists for this address, a password reset email has been sent.',Boolean(error));
  });
}
function applyAuthSession(session){
  const previousId=authSession?.user?.id||null,nextId=session?.user?.id||null;
  if(previousId===nextId){authSession=session;updateChrome();return}
  authSession=session;state=loadState();
  if(session?.user){
    const name=session.user.user_metadata?.full_name||session.user.email?.split('@')[0]||'Learner';
    state.username=name;
    closeAuth();
    syncProgressFromCloud();
  }
  updateChrome();render();
}
function statLine(label,value){return `<div class="settings-row"><div class="settings-row-top"><b>${label}</b><b style="color:var(--cyan)">${value}</b></div></div>`}

function renderSettings(){
  $('#view').innerHTML=`<div class="page-head"><div><div class="eyebrow">Personalize SkillForge</div><h1>Settings</h1></div></div><div class="dashboard-grid"><div class="card settings-card"><div class="card-header" style="margin:-22px -22px 10px"><h3>Appearance & preferences</h3></div><div class="settings-row"><div class="settings-row-top"><div><b>Dark / light mode</b><p>Choose your preferred interface theme.</p></div><button class="secondary-btn" id="settings-theme">Switch to ${state.theme==='dark'?'Light':'Dark'}</button></div></div><div class="settings-row"><div class="settings-row-top"><div><b>Study reminders</b><p>Frontend demo preference for daily reminders.</p></div><button class="toggle ${state.preferences.reminders?'on':''}" data-pref="reminders"><span></span></button></div></div><div class="settings-row"><div class="settings-row-top"><div><b>Weekly progress report</b><p>Receive a summary at the end of each week.</p></div><button class="toggle ${state.preferences.weekly?'on':''}" data-pref="weekly"><span></span></button></div></div></div><div class="card settings-card"><div class="card-header" style="margin:-22px -22px 10px"><h3>Account</h3></div><div class="settings-row"><div class="settings-row-top"><div><b>Display name</b><p>${escapeHtml(state.username)}</p></div><button class="secondary-btn" id="edit-name">Edit name</button></div></div><div class="settings-row"><div class="settings-row-top"><div><b>Reset learning progress</b><p>This permanently clears XP, lessons and quiz scores.</p></div><button class="danger-btn" id="reset-progress">Reset</button></div></div></div></div>`;
}

function averageQuiz(){ const vals=Object.values(state.quizScores); if(!vals.length) return 0; return Math.round(vals.reduce((sum,v)=>sum+v.score/v.total*100,0)/vals.length); }
function initials(name){return name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpper();}
function escapeHtml(str){return String(str).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
function toast(message,type='info'){const el=document.createElement('div');el.className=`toast ${type}`;el.textContent=message;$('#toast-container').appendChild(el);setTimeout(()=>el.remove(),3000)}

// Global delegated interactions
 document.addEventListener('click',e=>{
  if(e.target.closest('[data-auth-open]')){openAuth()}
  const route=e.target.closest('[data-route],[data-go]'); if(route){ const target=route.dataset.go||route.dataset.route; e.preventDefault(); navigate(target); }
  const skill=e.target.closest('[data-skill][data-learn]'); if(skill&&!e.target.closest('.skill-card')&&false){}
  const lessonBtn=e.target.closest('[data-skill][data-learn]'); if(lessonBtn){navigate(`learning/${lessonBtn.dataset.skill}/${lessonBtn.dataset.learn}`)}
  const lessonItem=e.target.closest('[data-lesson-index][data-skill]'); if(lessonItem){navigate(`learning/${lessonItem.dataset.skill}/${lessonItem.dataset.lessonIndex}`)}
  const skillCard=e.target.closest('.mini-course[data-skill],.skill-card [data-skill]'); if(skillCard&&e.target.closest('.skill-card')){navigate(`learning/${skillCard.dataset.skill}/0`)}
  const quiz=e.target.closest('[data-quiz]'); if(quiz){navigate(`quizzes/${quiz.dataset.quiz}`)}
  const practice=e.target.closest('[data-practice]'); if(practice){navigate(`practice/${practice.dataset.practice}`)}

  const complete=$('#complete-lesson'); if(e.target.closest('#complete-lesson')&&complete){const id=`${complete.dataset.skill}-${complete.dataset.index}`;if(!state.completedLessons.includes(id)){state.completedLessons.push(id);state.xp+=30;if(state.completedLessons.length===1){} saveState();complete.innerHTML='Completed &nbsp;<i class="fa-solid fa-check"></i>';toast('Lesson completed · +30 XP','success')}else toast('This lesson is already complete','info')}

  const answer=e.target.closest('[data-answer]'); if(answer&&activeQuiz){const i=Number(answer.dataset.answer);const q=activeQuiz[quizIndex];if(q.type==='multi'){quizAnswers=quizAnswers.includes(i)?quizAnswers.filter(x=>x!==i):[...quizAnswers,i]}else quizAnswers=[i]; $$('.answer-option').forEach((el,n)=>el.classList.toggle('selected',quizAnswers.includes(n))); $('#submit-answer').disabled=!quizAnswers.length;}

  const submit=$('#submit-answer');
  if(e.target.closest('#submit-answer')&&submit){
    if(!quizSubmitted){
      const skillId=location.hash.split('/')[1]||'html';
      const skill=skills.find(s=>s.id===skillId)||skills[0];
      const q=activeQuiz[quizIndex];
      const correct=q.answer.slice().sort().join(',')===quizAnswers.slice().sort().join(',');
      if(correct) quizCorrectCount++;
      submitQuizAnswer(skill);
    }else{
      if(quizIndex<activeQuiz.length-1){
        quizIndex++; quizSubmitted=false; quizAnswers=[];
        const skill=skills.find(s=>s.id===location.hash.split('/')[1])||skills[0]; drawQuiz(skill);
      }else{
        const skill=skills.find(s=>s.id===location.hash.split('/')[1])||skills[0]; finishQuiz(skill);
      }
    }
  }

  if(e.target.closest('#claim-daily')){if(!state.dailyClaimed){state.dailyClaimed=true;state.xp+=80;state.challengeCompleted.push('daily');saveState();$('#claim-daily').textContent='Challenge claimed';$('#claim-daily').disabled=true;toast('Daily challenge complete · +80 XP','success')}}
  if(e.target.closest('#theme-toggle')){state.theme=state.theme==='dark'?'light':'dark';saveState()}
  if(e.target.closest('#settings-theme')){state.theme=state.theme==='dark'?'light':'dark';saveState();renderSettings()}
  if(e.target.closest('[data-pref]')){const b=e.target.closest('[data-pref]');const key=b.dataset.pref;state.preferences[key]=!state.preferences[key];b.classList.toggle('on',state.preferences[key]);saveState();toast('Preference saved','success')}
  if(e.target.closest('#edit-name')){const name=prompt('Enter your display name',state.username);if(name&&name.trim()){state.username=name.trim();saveState();render();toast('Profile name updated','success')}}
  if(e.target.closest('#reset-progress')){if(confirm('Reset all learning progress? This cannot be undone.')){state={...defaultState};saveState();navigate('dashboard');toast('Progress has been reset','info')}}
  if(e.target.closest('#sign-out')){authClient?.auth.signOut().then(({error})=>{if(error)toast(error.message,'info');else toast('Logged out','success')})}
 });

$('#menu-toggle').addEventListener('click',()=>{$('#sidebar').classList.add('open');$('#overlay').classList.add('show')});
$('#overlay').addEventListener('click',()=>{$('#sidebar').classList.remove('open');$('#overlay').classList.remove('show')});
$('#notification-btn').addEventListener('click',()=>toast('You have no unread notifications','info'));
$('#global-search').addEventListener('keydown',e=>{if(e.key==='Enter'){const q=e.target.value.trim().toLower();if(q){navigate('explore');setTimeout(()=>{const input=$('#skill-search');if(input){input.value=q;input.dispatchEvent(new Event('input'))}},50)}}});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#global-search').focus()}});
window.addEventListener('hashchange',render);
setupAuth();
render();