from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from users.models import UserProfile


def _user(nombre, role, **extra):
    u = User.objects.create(username=nombre, email=f'{nombre}@x.ar',
                            first_name=nombre.title(), last_name='Ape')
    UserProfile.objects.create(user=u, role=role, **extra)
    return u


def _c(u):
    c = APIClient()
    c.force_authenticate(u)
    return c


class AdminCursosTests(APITestCase):
    def setUp(self):
        self.admin = _user('jefe', 'ADMIN')
        self.valores = [v for v, _ in UserProfile.COURSE_CHOICES]
        a, b = self.valores[0], self.valores[1]
        self.b1 = _user('uno', 'USER', courses=[a, b])
        self.b2 = _user('dos', 'USER', courses=[a])
        self.b3 = _user('tres', 'USER')
        self.medico = _user('doc', 'DOCTOR', courses=[a])

    def test_resumen_cuenta_solo_buzos(self):
        r = _c(self.admin).get('/api/admin/cursos/resumen/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data['total_buzos'], 3)
        self.assertEqual(r.data['sin_cursos'], 1)
        por = {c['valor']: c for c in r.data['cursos']}
        self.assertEqual(por[self.valores[0]]['cantidad'], 2)
        self.assertEqual(por[self.valores[1]]['cantidad'], 1)
        self.assertEqual(len(r.data['cursos']), len(self.valores))

    def test_resumen_trae_el_anio_y_el_grupo_de_cada_buzo(self):
        UserProfile.objects.filter(user=self.b1).update(basic_course_year=2015)
        r = _c(self.admin).get('/api/admin/cursos/resumen/')
        por = {b['id']: b for b in r.data['buzos']}
        self.assertEqual(por[self.b1.pk]['anio_cbsfbe'], 2015)
        self.assertEqual(por[self.b1.pk]['grupo']['codigo'], 'INMORTALES')
        self.assertIsNone(por[self.b2.pk]['anio_cbsfbe'])
        self.assertIsNone(por[self.b2.pk]['grupo'])
        grupos = {g['codigo']: g['cantidad'] for g in r.data['grupos']}
        self.assertEqual(grupos['INMORTALES'], 1)
        self.assertEqual(r.data['sin_grupo'], 2)

    def test_filtrar_por_grupo_restringe_el_resumen(self):
        UserProfile.objects.filter(user=self.b1).update(basic_course_year=2015)
        c = _c(self.admin)
        r = c.get('/api/admin/cursos/resumen/?grupo=INMORTALES')
        self.assertEqual(r.data['grupo'], 'INMORTALES')
        self.assertEqual(r.data['total_buzos'], 1)
        self.assertEqual([b['id'] for b in r.data['buzos']], [self.b1.pk])
        por = {x['valor']: x for x in r.data['cursos']}
        self.assertEqual(por[self.valores[0]]['cantidad'], 1)
        # Los contadores de los botones siguen siendo sobre todos.
        self.assertEqual(r.data['sin_grupo'], 2)

        r = c.get('/api/admin/cursos/resumen/?grupo=sin')
        self.assertEqual({b['id'] for b in r.data['buzos']}, {self.b2.pk, self.b3.pk})

        r = c.get('/api/admin/cursos/resumen/?grupo=inventado')
        self.assertIsNone(r.data['grupo'])
        self.assertEqual(r.data['total_buzos'], 3)

    def test_perfil_del_buzo_marca_los_cursos_hechos(self):
        r = _c(self.admin).get(f'/api/admin/buzos/{self.b1.pk}/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual([c['valor'] for c in r.data['cursos']], self.valores[:2])

    def test_perfil_de_un_no_buzo_da_404(self):
        self.assertEqual(
            _c(self.admin).get(f'/api/admin/buzos/{self.medico.pk}/').status_code, 404)

    def test_solo_el_administrador(self):
        for u in (self.b1, self.medico):
            c = _c(u)
            self.assertEqual(c.get('/api/admin/cursos/resumen/').status_code, 403)
            self.assertEqual(c.get(f'/api/admin/buzos/{self.b2.pk}/').status_code, 403)
        self.assertEqual(APIClient().get('/api/admin/cursos/resumen/').status_code, 401)
