// Name, color, sentences and lists of the installer screens. The lists match what build/installer.nsh deletes.
const SETUP_APPS = {
  tikko: {
    name: 'Tikko', beta: true, close: true, startup: true,
    color: { acc: '#2fc79d', hi: '#48d6ae', on: '#00231a', tint: '#6fe7c6', ring: 'rgba(111,231,198,.7)' },
    pt: { what: 'Conta quanto tempo você passa em cada programa.', data: ['Ajustes', 'Lista de programas', 'Todo o tempo contado'], files: ['Seus arquivos', 'Os outros apps'], also: 'Apagar também meus ajustes e o tempo contado' },
    en: { what: 'Counts the time you spend in each program.', data: ['Settings', 'Program list', 'All counted time'], files: ['Your files', 'Your other apps'], also: 'Also delete my settings and counted time' },
  },
};
