// Writes the email; the visitor sends it from their own address, so nothing is sent or kept by this page.
document.getElementById('ask').addEventListener('submit', event => {
  event.preventDefault();
  const said = name => event.target.elements[name].value.trim();
  const from = said('name') + (said('firm') ? ', ' + said('firm') : '');
  const body = ['Hello,', 'I would like to discuss your cost model.', said('note'), from]
    .filter(Boolean)
    .join('\r\n\r\n');
  const address = ['info', 'prpht.net'].join('@');
  document.getElementById('after').textContent =
    'Your email app should now be open. If it is not, write to ' + address + ' and we will get back to you.';
  location.href =
    'mailto:' +
    address +
    '?subject=' +
    encodeURIComponent('Investor enquiry: ' + from) +
    '&body=' +
    encodeURIComponent(body);
});
