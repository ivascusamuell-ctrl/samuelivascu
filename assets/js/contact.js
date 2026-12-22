/* ===== Contact form ===== */
(function(){
  const form=document.getElementById('contactForm'); if(!form)return;
  const btn=form.querySelector('.send-btn'), out=document.getElementById('formMsg');
  const say=m=>{out.textContent=m;out.classList.toggle('show',!!m);};
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const name=form.name.value.trim(), email=form.email.value.trim(), message=form.message.value.trim();
    if(!name||!email||!message){say('Please fill in your name, email and message.');return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){say('That email address doesn’t look right.');form.email.focus();return;}
    if(form._gotcha.value)return;                // filled in by bots only
    say('');
    btn.disabled=true;btn.textContent='Sending…';
    try{
      const res=await fetch('https://formspree.io/f/xwvyznpj',{
        method:'POST',
        headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({name,email,message})
      });
      if(!res.ok)throw new Error('send failed');
      form.reset();
      say('Thank you, your message has been sent. I’ll get back to you soon.');
    }catch(err){
      say('The message could not be sent. Please try again, or email contact@ivascumusic.com.');
    }
    btn.disabled=false;btn.textContent='Send message';
  });
})();
