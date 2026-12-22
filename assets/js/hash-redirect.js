/* Old single-page links: /#projects and /#contact now live at their own URLs */
(function(){
  function go(){
    var to={projects:'/projects/',contact:'/contact/'}[location.hash.replace('#','').toLowerCase()];
    if(to)location.replace(to);
  }
  go();
  addEventListener('hashchange',go);   // the hash can also change while Home is already open
})();
