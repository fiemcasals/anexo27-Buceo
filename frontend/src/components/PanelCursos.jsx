import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import BarraLateral from './BarraLateral';

// Panel del administrador: cuántos buzos tienen cada curso, en barras. Tocar una
// barra muestra quiénes son, con el enlace a su perfil. Arriba, un filtro por
// grupo del CBSFBE restringe todo el panel; abajo, los buzos agrupados por
// grupo, con el año del curso que declararon.

function PastillaDeGrupo({ grupo }) {
  if (!grupo) return <span className="badge text-bg-light border">Sin grupo</span>;
  return (
    <span className="badge" style={{ background: grupo.color, color: '#fff' }}>
      {grupo.nombre}
    </span>
  );
}

function DatosDelCurso({ buzo }) {
  return (
    <span className="ms-2" style={{ fontSize: '12.5px', color: 'var(--texto-suave)' }}>
      {buzo.anio_cbsfbe ? `CBSFBE ${buzo.anio_cbsfbe}` : 'Sin año de CBSFBE'}
      {' '}<PastillaDeGrupo grupo={buzo.grupo} />
    </span>
  );
}

// Los buzos en secciones, una por grupo y al final los que no tienen. Dentro de
// cada grupo, por año de curso y después como vienen (por apellido).
function agruparPorGrupo(buzos, grupos) {
  const secciones = grupos.map((g) => ({
    clave: g.codigo, grupo: g,
    buzos: buzos.filter((b) => b.grupo?.codigo === g.codigo),
  }));
  secciones.push({ clave: 'sin', grupo: null, buzos: buzos.filter((b) => !b.grupo) });
  for (const s of secciones) {
    s.buzos = [...s.buzos].sort((a, b) => (a.anio_cbsfbe || 0) - (b.anio_cbsfbe || 0));
  }
  return secciones.filter((s) => s.buzos.length > 0);
}

const PanelCursos = ({ onLogout, perfil }) => {
  const [datos, setDatos] = useState(null);
  const [fallo, setFallo] = useState('');
  const [abierto, setAbierto] = useState(null);
  const [grupo, setGrupo] = useState('');

  useEffect(() => {
    let vigente = true;
    api.get('admin/cursos/resumen/', { params: grupo ? { grupo } : {} })
      .then((res) => { if (vigente) { setDatos(res.data); setFallo(''); } })
      .catch(() => { if (vigente) setFallo('No se pudo traer el resumen de cursos.'); });
    return () => { vigente = false; };
  }, [grupo]);

  const total = datos?.total_buzos || 0;
  const cursos = datos ? [...datos.cursos].sort((a, b) => b.cantidad - a.cantidad) : [];
  const maximo = Math.max(1, ...cursos.map((c) => c.cantidad));

  return (
    <div className="d-flex" style={{ minHeight: '100vh' }}>
      <BarraLateral role={perfil?.role} onLogout={onLogout} />
      <div className="flex-grow-1 bg-light">
        <div className="mx-auto px-3 py-4" style={{ maxWidth: '900px' }}>
          <h1 className="fw-bold mb-1" style={{ fontSize: '20px', color: 'var(--texto-fuerte)' }}>
            Cursos
          </h1>
          <div className="mb-3" style={{ fontSize: '13px', color: 'var(--texto-suave)' }}>
            Buzos con cada curso de buceo. Tocá una barra para ver quiénes son.
          </div>

          {datos && (
            <div className="d-flex flex-wrap gap-2 mb-3" role="tablist" aria-label="Filtrar por grupo">
              {[
                { clave: '', rotulo: 'Todos los grupos',
                  cantidad: datos.grupos.reduce((n, g) => n + g.cantidad, 0) + datos.sin_grupo },
                ...datos.grupos.map((g) => ({ clave: g.codigo, rotulo: g.nombre, cantidad: g.cantidad, color: g.color })),
                { clave: 'sin', rotulo: 'Sin grupo', cantidad: datos.sin_grupo },
              ].map((f) => {
                const activo = grupo === f.clave;
                return (
                  <button key={f.clave || 'todos'} type="button" role="tab" aria-selected={activo}
                          className="border-0 d-flex align-items-center gap-2"
                          onClick={() => { setGrupo(f.clave); setAbierto(null); }}
                          style={{
                            background: activo ? (f.color || 'var(--borde)') : 'var(--superficie-2)',
                            color: activo ? '#fff' : 'var(--texto-fuerte)',
                            borderRadius: '999px', padding: '7px 15px', fontSize: '12.5px',
                            fontWeight: activo ? 600 : 400,
                          }}>
                    {f.color && !activo && (
                      <span aria-hidden="true" style={{
                        width: '10px', height: '10px', borderRadius: '50%', background: f.color,
                      }} />
                    )}
                    {f.rotulo} <span style={{ opacity: 0.6 }}>{f.cantidad}</span>
                  </button>
                );
              })}
            </div>
          )}

          {fallo && <div className="alert alert-warning" role="alert">{fallo}</div>}
          {!datos && !fallo && <div className="text-muted">Cargando…</div>}

          {datos && (
            <>
              <div className="d-flex flex-wrap gap-2 mb-3">
                <span className="badge text-bg-secondary">{total} buzos</span>
                <span className="badge text-bg-secondary">{datos.sin_cursos} sin ningún curso marcado</span>
              </div>

              <div className="card p-3">
                {total === 0 && <div className="text-muted">Todavía no hay buzos registrados.</div>}
                {cursos.map((c) => {
                  const activo = c.valor === abierto;
                  return (
                    <div key={c.valor} className="mb-1">
                    <button type="button"
                            className="btn text-start p-2 border-0 w-100 barra-curso"
                            style={{ background: activo ? 'var(--superficie-2)' : 'transparent' }}
                            aria-expanded={activo}
                            aria-label={`${c.etiqueta}: ${c.cantidad} de ${total} buzos`}
                            onClick={() => setAbierto(activo ? null : c.valor)}>
                      <div className="d-flex justify-content-between gap-2" style={{ fontSize: '14px' }}>
                        <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{c.etiqueta}</span>
                        <span className="fw-semibold">{c.cantidad}</span>
                      </div>
                      <div style={{ height: '10px', background: 'var(--borde)', borderRadius: '5px' }}
                           aria-hidden="true">
                        <div style={{
                          height: '100%', borderRadius: '5px', background: 'var(--oro)',
                          width: `${(c.cantidad / maximo) * 100}%`,
                          minWidth: c.cantidad ? '4px' : 0,
                        }} />
                      </div>
                    </button>
                    {activo && (
                      <div className="mx-2 mb-2 px-3 py-2 rounded-3"
                           style={{ border: '1px solid var(--borde)', borderLeft: '3px solid var(--oro)' }}>
                        {c.buzos.length === 0
                          ? <div className="text-muted" style={{ fontSize: '14px' }}>
                              Ningún buzo marcó este curso.
                            </div>
                          : (
                            <ul className="mb-0 ps-3" style={{ fontSize: '14px' }}>
                              {c.buzos.map((b) => (
                                <li key={b.id}>
                                  <Link to={`/usuarios?abrir=${b.id}`}>{b.nombre}</Link>
                                  <DatosDelCurso buzo={b} />
                                </li>
                              ))}
                            </ul>
                          )}
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>

              <h2 className="fw-bold mt-4 mb-2" style={{ fontSize: '16px', color: 'var(--texto-fuerte)' }}>
                Buzos por grupo
              </h2>
              <div className="card p-3">
                {datos.buzos.length === 0 && (
                  <div className="text-muted">No hay buzos en este grupo.</div>
                )}
                {agruparPorGrupo(datos.buzos, datos.grupos).map((sec) => (
                  <div key={sec.clave} className="mb-3">
                    <div className="d-flex align-items-center gap-2 mb-1 pb-1"
                         style={{ borderBottom: `2px solid ${sec.grupo?.color || 'var(--borde)'}` }}>
                      <PastillaDeGrupo grupo={sec.grupo} />
                      <span style={{ fontSize: '13px', color: 'var(--texto-suave)' }}>
                        {sec.buzos.length} {sec.buzos.length === 1 ? 'buzo' : 'buzos'}
                      </span>
                    </div>
                    <ul className="list-unstyled mb-0" style={{ fontSize: '14px' }}>
                      {sec.buzos.map((b) => (
                        <li key={b.id} className="d-flex justify-content-between gap-2 py-1"
                            style={{ borderBottom: '1px solid var(--superficie-2)' }}>
                          <Link to={`/usuarios?abrir=${b.id}`} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                            {b.nombre}
                          </Link>
                          <span style={{ color: 'var(--texto-suave)', whiteSpace: 'nowrap' }}>
                            {b.anio_cbsfbe ? `CBSFBE ${b.anio_cbsfbe}` : 'Sin año'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PanelCursos;
