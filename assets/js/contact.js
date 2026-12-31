/* ===== Contact form ===== */
(function(){
  const SITE_KEY='0x4AAAAAAHK8U8B0hdBuWaKw';   // Cloudflare Turnstile site key (public). Empty = no captcha.
  const form=document.getElementById('contactForm'); if(!form)return;
  const btn=form.querySelector('.send-btn'), out=document.getElementById('formMsg'), box=document.getElementById('captcha');
  const say=m=>{out.textContent=m;out.classList.toggle('show',!!m);};
  const NO_CHECK='The spam check could not load. Please turn off your ad blocker, or email contact@ivascumusic.com.';
  let token='', widget=null, broken=false;
  const resetCheck=()=>{token='';if(widget!==null)window.turnstile.reset(widget);};

  if(SITE_KEY&&box){
    box.hidden=false;
    window.onTurnstileReady=()=>{
      widget=window.turnstile.render(box,{
        sitekey:SITE_KEY,
        theme:'light',
        size:box.clientWidth<300?'compact':'flexible',
        callback:t=>{token=t;broken=false;if(out.dataset.check){delete out.dataset.check;say('');}},
        'expired-callback':()=>{token='';},
        'error-callback':()=>{token='';broken=true;return true;}
      });
    };
    const s=document.createElement('script');
    s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileReady';
    s.async=true;
    s.onerror=()=>{broken=true;box.hidden=true;};
    document.head.appendChild(s);
  }

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    delete out.dataset.check;
    const name=form.name.value.trim(), email=form.email.value.trim(), message=form.message.value.trim();
    if(!name||!email||!message){say('Please fill in your name, email and message.');return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){say('That email address doesn’t look right.');form.email.focus();return;}
    if(form._gotcha.value)return;                // filled in by bots only
    if(SITE_KEY&&!token){
      if(broken)say(NO_CHECK);
      else{out.dataset.check='1';say('Please complete the check above, then send again.');}
      return;
    }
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
    resetCheck();                                // each check only works once
    btn.disabled=false;btn.textContent='Send message';
  });
})();
