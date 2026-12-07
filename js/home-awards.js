/* Home page — Awards & Recognition section:
   start the cards' entry animation only when the section scrolls into view
   (otherwise it would already be over before anyone reaches it). */
(function () {
  "use strict";

  var section = document.getElementById("awards");
  if (!section) return;

  if (!("IntersectionObserver" in window)) {
    section.classList.add("is-inview");
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    if (entries[0].isIntersecting) {
      section.classList.add("is-inview");
      io.disconnect();
    }
  }, { threshold: 0.2 });

  io.observe(section);
})();
