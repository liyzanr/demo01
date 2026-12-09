/* Shared prototype interactions: inline handlers are extracted here. */
document.addEventListener('click', function (event) {
  var alertTarget = event.target.closest('[data-alert]');
  if (alertTarget) {
    alert(alertTarget.getAttribute('data-alert'));
  }
});

document.addEventListener('keydown', function (event) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  var alertTarget = event.target.closest('[data-alert]');
  if (alertTarget) {
    event.preventDefault();
    alert(alertTarget.getAttribute('data-alert'));
  }
});
