# Portafolio de César Iván Ávila Díaz

Sitio estático publicado con GitHub Pages en **https://ivandiaz25.github.io**.

Contenido:

- `index.html`: presentación, proyectos, experiencia, habilidades y contacto.
- `proyectos/`: un caso de estudio por proyecto (problema, implementación, resultado e impacto).
- `dashboards/`: dashboards de abandono universitario y de tasación de viviendas (HTML + Plotly.js, sin servidor).
- `apps/`: simuladores de abandono universitario y de viviendas, y app de medición de la poza de fusión. Los modelos se ejecutan en el navegador.
- `assets/`: estilos, imágenes de los proyectos, fuentes IBM Plex (licencia SIL OFL, ver `assets/fonts/OFL-IBM-Plex.txt`) y Plotly.js (licencia MIT, en `assets/vendor/`).

Las páginas se generan con `../sitio_gen/generar.py`: el texto del sitio se edita ahí y no directamente en el HTML. Los dashboards y las apps se toman del repositorio de cada proyecto y el generador les añade la barra de navegación.

Repositorios de los proyectos:

- [valoracion-viviendas-ames](https://github.com/ivandiaz25/valoracion-viviendas-ames)
- [riesgo-abandono-universitario](https://github.com/ivandiaz25/riesgo-abandono-universitario)
- [monitoreo-poza-fusion-waam](https://github.com/ivandiaz25/monitoreo-poza-fusion-waam)

Para verlo en el computador basta con abrir `index.html`, o servirlo con `python -m http.server` desde esta carpeta.
