document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('applicationForm');
  const status = document.getElementById('applicationStatus');
  if (!form || !status) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    status.textContent = 'Submitting your application…';
    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form).entries()))
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Submission failed. Please try again.');
      status.textContent = `Application received. Your reference number is ${result.reference}. Please keep it.`;
      form.reset();
    } catch (error) {
      status.textContent = error.message || 'Unable to submit. Please try again later.';
    } finally {
      submit.disabled = false;
    }
  });
});
