/* ===== Contact form ===== */
(function(){
  const SITE_KEY='0x4AAAAAAHK8U8B0hdBuWaKw';   // Cloudflare Turnstile site key (public). Empty = no captcha.
  const form=document.getElementById('contactForm'); if(!form)return;
  const btn=form.querySelector('.send-btn'), out=document.getElementById('formMsg'), box=document.getElementById('captcha');
  const say=m=>{out.textContent=m;out.classList.toggle('show',!!m);};
  const NO_CHECK='The spam check could not load. Please turn off your ad blocker, or email contact@ivascumusic.com.';
  const CHECKING='One quick check, then your message sends itself.';
  let token='', widget=null, waiting=false;     // waiting = Send was pressed, check still running

  /* The check only appears after Send is pressed, and the message goes out as soon as it passes. */
  const clearCheck=()=>{token='';waiting=false;if(widget!==null){window.turnstile.remove(widget);widget=null;}box.hidden=true;};
  const checkFailed=()=>{token='';if(waiting)say(NO_CHECK);return true;};
  const renderCheck=()=>{
    if(!waiting||widget!==null)return;
    widget=window.turnstile.render(box,{
      sitekey:SITE_KEY,
      theme:'light',
      size:box.clientWidth<300?'compact':'flexible',
      callback:t=>{token=t;if(waiting){waiting=false;send();}},
      'expired-callback':()=>{token='';},
      'error-callback':checkFailed
    });
  };
  const startCheck=()=>{
    waiting=true;box.hidden=false;say(CHECKING);
    box.scrollIntoView({block:'center',behavior:'smooth'});
    if(window.turnstile){renderCheck();return;}
    if(document.getElementById('turnstileJs'))return;             // already loading
    window.onTurnstileReady=renderCheck;
    const s=document.createElement('script');
    s.id='turnstileJs';s.async=true;
    s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileReady';
    s.onerror=()=>{s.remove();checkFailed();waiting=false;box.hidden=true;};
    document.head.appendChild(s);
  };

  const send=async()=>{
    const name=form.name.value.trim(), email=form.email.value.trim(), message=form.message.value.trim();
    if(!name||!email||!message){say('Please fill in your name, email and message.');return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){say('That email address doesn’t look right.');form.email.focus();return;}
    if(form._gotcha.value)return;                // filled in by bots only
    if(SITE_KEY&&box&&!token){startCheck();return;}
    say('');
    btn.disabled=true;btn.textContent='Sending…';
    try{
      const data=new FormData();
      data.append('name',name);data.append('email',email);data.append('message',message);
      if(token)data.append('cf-turnstile-response',token);
      const res=await fetch('https://formspree.io/f/xwvyznpj',{method:'POST',headers:{'Accept':'application/json'},body:data});
      if(!res.ok)throw new Error('send failed');
      form.reset();
      say('Thank you, your message has been sent. I’ll get back to you soon.');
    }catch(err){
      say('The message could not be sent. Please try again, or email contact@ivascumusic.com.');
    }
    if(box)clearCheck();                         // each check only works once
    btn.disabled=false;btn.textContent='Send message';
  };
  form.addEventListener('submit',e=>{e.preventDefault();if(!btn.disabled)send();});
})();
