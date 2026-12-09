function setPeriod(btn, period) {
  document.querySelectorAll('.btn-group button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  var note = document.getElementById('periodNote');
  if (note) note.textContent = '已选择：' + period + '（演示数据不变）';
}

document.querySelectorAll('[data-period]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    setPeriod(btn, btn.getAttribute('data-period'));
  });
});
