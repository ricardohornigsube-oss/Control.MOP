"""Pruebas únicamente en un esquema temporal de PostgreSQL ficticio."""
import os
from pathlib import Path
import unittest
import uuid


@unittest.skipUnless(os.environ.get('MOP_TEST_POSTGRES_DSN'), 'Requiere PostgreSQL de prueba')
class ModeloObjetivoPostgresTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import psycopg
        from psycopg import sql
        from psycopg.conninfo import make_conninfo
        cls.psycopg, cls.sql = psycopg, sql
        cls.base = os.environ['MOP_TEST_POSTGRES_DSN']
        cls.schema = 'qa_modelo_' + uuid.uuid4().hex
        with psycopg.connect(cls.base, autocommit=True) as db:
            db.execute(sql.SQL('CREATE SCHEMA {}').format(sql.Identifier(cls.schema)))
        cls.addClassCleanup(cls.borrar_esquema_temporal)
        cls.dsn = make_conninfo(cls.base, options='-c search_path=' + cls.schema)
        ruta = Path(__file__).resolve().parents[1] / 'base_datos/postgresql/001_cartera_objetivo.sql'
        migracion = ruta.read_text(encoding='utf-8')
        with psycopg.connect(cls.dsn) as db:
            db.execute(migracion, prepare=False)
            db.execute(migracion, prepare=False)
            controles = (ruta.parent / '002_controles_financieros.sql').read_text(encoding='utf-8')
            db.execute(controles, prepare=False)
            db.execute(controles, prepare=False)

    @classmethod
    def borrar_esquema_temporal(cls):
        with cls.psycopg.connect(cls.base, autocommit=True) as db:
            db.execute(cls.sql.SQL('DROP SCHEMA {} CASCADE').format(cls.sql.Identifier(cls.schema)))

    def setUp(self):
        self.db = self.psycopg.connect(self.dsn)
        self.addCleanup(self.db.close)
        self.db.execute("INSERT INTO cartera_servicios VALUES ('S1','Fibra'),('S2','Licencias')")
        self.db.execute("INSERT INTO cartera_iniciativas(id,servicio_id,nombre) VALUES ('I1','S1','Inicio'),('I2','S2','Otro')")
        self.db.execute("INSERT INTO cartera_rfis VALUES ('R1','I1')")
        self.db.execute("INSERT INTO cartera_procedimientos VALUES ('P1','I1','R1','licitacion_publica')")
        self.db.execute("INSERT INTO cartera_contratos VALUES ('C1','P1','CLP',100000,'2026-01-01','2026-12-31')")
        self.db.execute("INSERT INTO cartera_items_contrato VALUES ('T1','C1','Instalación','29.06','CLP',40000)")

    def assert_rechazado(self, consulta):
        with self.assertRaises(self.psycopg.IntegrityError):
            with self.db.transaction():
                self.db.execute(consulta)

    def test_renovacion_solo_del_mismo_servicio(self):
        self.db.execute("INSERT INTO cartera_iniciativas VALUES ('I3','S1','Renovación','I1')")
        self.assert_rechazado("INSERT INTO cartera_iniciativas VALUES ('I4','S2','Inválida','I1')")

    def test_rfi_de_otra_iniciativa(self):
        self.assert_rechazado("INSERT INTO cartera_procedimientos VALUES ('P2','I2','R1','compra_agil')")

    def test_finanzas_origen_y_contrato(self):
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('F1','C1','T1','factura','2026-02-01',1000,'CLP',NULL,NULL)")
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('PG1','C1',NULL,'pago','2026-02-02',500,'CLP','F1','factura')")
        self.assert_rechazado("INSERT INTO cartera_eventos_financieros VALUES ('RV1','C1',NULL,'reverso','2026-02-03',100,'CLP','F1','factura')")
        self.assert_rechazado("INSERT INTO cartera_eventos_financieros VALUES ('NC1','C1',NULL,'nota_credito','2026-02-03',100,'USD','F1','factura')")

    def test_presupuesto_item_y_moneda(self):
        self.db.execute("INSERT INTO cartera_presupuestos VALUES ('B1',2026,'29.06','Fiscal','CLP',100000)")
        self.db.execute("INSERT INTO cartera_asignaciones_presupuesto VALUES ('A1','B1','T1','29.06','CLP',40000)")
        self.assert_rechazado("INSERT INTO cartera_asignaciones_presupuesto VALUES ('A2','B1','T1','22','CLP',100)")
        self.assert_rechazado("INSERT INTO cartera_asignaciones_presupuesto VALUES ('A3','B1','T1','29.06','CLP',100)")

    def test_versiones_y_revisiones(self):
        self.db.execute("INSERT INTO cartera_personas VALUES ('U1','Persona QA','Técnica')")
        self.db.execute("INSERT INTO cartera_documentos(id,nombre,procedimiento_id) VALUES ('D1','Bases','P1')")
        self.db.execute("INSERT INTO cartera_versiones_documento VALUES ('V1','D1',1,'2026-02-01','archivo ficticio')")
        self.db.execute("INSERT INTO cartera_revisiones_documento VALUES ('RV1','V1','U1','Técnica','conforme','Comentario QA','2026-02-01')")
        self.assert_rechazado("INSERT INTO cartera_versiones_documento VALUES ('V2','D1',1,'2026-02-02','duplicada')")
        self.assert_rechazado("INSERT INTO cartera_documentos(id,nombre,iniciativa_id,rfi_id) VALUES ('D2','Ambiguo','I1','R1')")

    def test_carga_transaccional_con_relaciones_fuera_de_orden(self):
        from base_datos.postgresql.cartera_objetivo import cargar_cartera_ficticia
        cartera = {
            'servicios': [{'id':'S-QA', 'nombre':'Servicio ficticio'}],
            'iniciativas': [
                {'id':'I-QA-2', 'nombre':'Renovación', 'servicio_id':'S-QA', 'predecesora_id':'I-QA-1'},
                {'id':'I-QA-1', 'nombre':'Inicio', 'servicio_id':'S-QA'},
            ],
            'rfis': [{'id':'R-QA', 'iniciativa_id':'I-QA-1'}],
            'procedimientos': [{'id':'P-QA', 'iniciativa_id':'I-QA-1', 'rfi_id':'R-QA', 'modalidad':'licitacion_publica'}],
            'contratos': [{'id':'C-QA', 'procedimiento_id':'P-QA', 'moneda':'CLP', 'monto_original':1000, 'inicio':'2026-01-01', 'termino':'2026-12-31'}],
            'items_contrato': [{'id':'T-QA', 'contrato_id':'C-QA', 'nombre':'Servicio', 'subtitulo':'22', 'moneda':'CLP', 'monto':1000}],
            'eventos_financieros': [
                {'id':'PG-QA', 'contrato_id':'C-QA', 'tipo':'pago', 'fecha':'2026-02-02', 'monto':500, 'moneda':'CLP', 'origen_id':'F-QA'},
                {'id':'F-QA', 'contrato_id':'C-QA', 'tipo':'factura', 'fecha':'2026-02-01', 'monto':1000, 'moneda':'CLP'},
            ],
            'presupuestos': [{'id':'B-QA', 'ano':2026, 'subtitulo':'22', 'fuente':'Fiscal', 'moneda':'CLP', 'inicial':1000}],
            'ajustes_presupuesto': [{'id':'AJ-QA','presupuesto_id':'B-QA','monto':100,'fecha':'2026-01-01','referencia':'Ajuste QA'}],
            'asignaciones_presupuesto': [{'id':'A-QA','presupuesto_id':'B-QA','item_id':'T-QA','monto':1000}],
            'personas': [{'id':'U-QA','nombre':'Persona QA','area':'Técnica'}],
            'documentos': [{'id':'D-QA','nombre':'Bases','entidad_tipo':'procedimiento','entidad_id':'P-QA'}],
            'versiones_documento': [{'id':'V-QA','documento_id':'D-QA','numero':1,'fecha':'2026-01-01','referencia':'Versión QA'}],
            'revisiones_documento': [{'id':'RV-QA','version_id':'V-QA','persona_id':'U-QA','area':'Técnica','decision':'conforme','comentario':'QA','fecha':'2026-01-02'}],
        }
        import copy
        original = copy.deepcopy(cartera)
        conteos = cargar_cartera_ficticia(self.dsn, cartera)
        self.assertEqual(cartera, original)
        self.assertEqual(conteos['iniciativas'], 2)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute("SELECT predecesora_id FROM cartera_iniciativas WHERE id='I-QA-2'").fetchone()[0], 'I-QA-1')
            self.assertEqual(db.execute("SELECT origen_id,origen_tipo FROM cartera_eventos_financieros WHERE id='PG-QA'").fetchone(), ('F-QA','factura'))
            self.assertEqual(db.execute("SELECT monto FROM cartera_asignaciones_presupuesto WHERE id='A-QA'").fetchone()[0], 1000)
            self.assertEqual(db.execute("SELECT version_id FROM cartera_revisiones_documento WHERE id='RV-QA'").fetchone()[0], 'V-QA')

    def test_colision_revierte_lote_sin_sobrescribir(self):
        from base_datos.postgresql.cartera_objetivo import cargar_cartera_ficticia
        with self.psycopg.connect(self.dsn) as db:
            db.execute("INSERT INTO cartera_servicios VALUES ('EXISTE-QA','Original ficticio')")
        lote = {'servicios':[{'id':'S-NUEVO','nombre':'No debe guardarse'},
                            {'id':'EXISTE-QA','nombre':'No debe sobrescribir'}]}
        with self.assertRaises(self.psycopg.IntegrityError):
            cargar_cartera_ficticia(self.dsn, lote)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM cartera_servicios WHERE id='S-NUEVO'").fetchone()[0], 0)
            self.assertEqual(db.execute("SELECT nombre FROM cartera_servicios WHERE id='EXISTE-QA'").fetchone()[0], 'Original ficticio')

    def test_comparacion_origen_destino_y_diferencias(self):
        from base_datos.postgresql.cartera_objetivo import cargar_cartera_ficticia
        from base_datos.postgresql.comparar_rc5_objetivo import comparar_rc5_objetivo
        destino = {
            'servicios':[{'id':'S-CMP','nombre':'Servicio QA'}],
            'iniciativas':[{'id':'I-CMP-1','nombre':'Primera','servicio_id':'S-CMP'},
                           {'id':'I-CMP-2','nombre':'Sucesora','servicio_id':'S-CMP','predecesora_id':'I-CMP-1'}],
            'procedimientos':[{'id':'P-CMP','iniciativa_id':'I-CMP-1','modalidad':'compra_agil'}],
            'contratos':[{'id':'C-CMP','procedimiento_id':'P-CMP','moneda':'CLP','monto_original':1000,'inicio':'2026-01-01','termino':'2026-12-31'}],
            'eventos_financieros':[{'id':'F-CMP','contrato_id':'C-CMP','tipo':'factura','fecha':'2026-02-01','monto':1000,'moneda':'CLP'},
                                   {'id':'PG-CMP','contrato_id':'C-CMP','tipo':'pago','fecha':'2026-02-02','monto':500,'moneda':'CLP','origen_id':'F-CMP'}],
        }
        cargar_cartera_ficticia(self.dsn, destino)
        respaldo = {'schema':'mop-rc5-prototype','version':1,
            'processes':[{'id':'P-ANT','name':'Primera','serviceKey':'Servicio QA','successor':'P-SUC'},
                         {'id':'P-SUC','name':'Sucesora','serviceKey':'Servicio QA'}],
            'records':[{'id':'Q','processId':'P-ANT','type':'Cuota planificada'},
                       {'id':'F','processId':'P-ANT','type':'Factura','date':'2026-02-01','amount':1000,'currency':'CLP','installmentId':'Q'},
                       {'id':'PG','processId':'P-ANT','type':'Pago','date':'2026-02-02','amount':500,'currency':'CLP','installmentId':'Q','sourceId':'F'}]}
        mapa = {'iniciativas':{'P-ANT':'I-CMP-1','P-SUC':'I-CMP-2'},
                'servicios':{'P-ANT':'S-CMP','P-SUC':'S-CMP'},
                'eventos':{'F':'F-CMP','PG':'PG-CMP'}}
        import copy
        original = copy.deepcopy(respaldo)
        informe = comparar_rc5_objetivo(self.dsn, respaldo, mapa)
        self.assertEqual(informe['incidencias'], [])
        self.assertEqual(informe['movimientos_mapeados_encontrados'], 2)
        self.assertFalse(informe['apto_para_produccion'])
        self.assertEqual(respaldo, original)
        respaldo['records'][1]['amount'] = 999
        respaldo['records'][2]['currency'] = 'USD'
        codigos = [x['codigo'] for x in comparar_rc5_objetivo(self.dsn, respaldo, mapa)['incidencias']]
        self.assertIn('monto_invalido_o_diferente', codigos)
        self.assertIn('moneda_diferente', codigos)
        with self.psycopg.connect(self.dsn) as db:
            db.execute("INSERT INTO cartera_eventos_financieros VALUES ('F-EXTRA','C-CMP',NULL,'factura','2026-02-05',50,'CLP',NULL,NULL)")
        informe_extra = comparar_rc5_objetivo(self.dsn, respaldo, mapa)
        self.assertEqual(informe_extra['movimientos_extra_en_iniciativas_mapeadas'], 1)
        self.assertIn('movimientos_destino_no_mapeados', [x['codigo'] for x in informe_extra['incidencias']])
        with self.assertRaises(ValueError):
            comparar_rc5_objetivo(self.dsn, respaldo, {'iniciativas':mapa['iniciativas'],
                'servicios':mapa['servicios'], 'eventos':{'F':'F-CMP','PG':'F-CMP'}})

    def test_lote_rechaza_pago_excesivo_sin_escrituras(self):
        from base_datos.postgresql.cartera_objetivo import cargar_cartera_ficticia
        from dominio.modelo_cartera import ErrorModelo
        lote = {
            'servicios':[{'id':'S-EXC','nombre':'Prueba ficticia'}],
            'iniciativas':[{'id':'I-EXC','nombre':'Prueba','servicio_id':'S-EXC'}],
            'procedimientos':[{'id':'P-EXC','iniciativa_id':'I-EXC','modalidad':'compra_agil'}],
            'contratos':[{'id':'C-EXC','procedimiento_id':'P-EXC','moneda':'CLP','monto_original':1000,'inicio':'2026-01-01','termino':'2026-12-31'}],
            'eventos_financieros':[{'id':'F-EXC','contrato_id':'C-EXC','tipo':'factura','fecha':'2026-02-01','monto':1000,'moneda':'CLP'},
                {'id':'PG-EXC','contrato_id':'C-EXC','tipo':'pago','fecha':'2026-02-02','monto':1001,'moneda':'CLP','origen_id':'F-EXC'}],
        }
        with self.assertRaisesRegex(ErrorModelo, 'pago neto acumulado'):
            cargar_cartera_ficticia(self.dsn, lote)
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM cartera_servicios WHERE id='S-EXC'").fetchone()[0], 0)

    def test_pagos_concurrentes_no_superan_factura(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        from base_datos.postgresql.cartera_objetivo import cargar_cartera_ficticia, registrar_evento_ficticio
        from dominio.modelo_cartera import ErrorModelo
        lote = {
            'servicios':[{'id':'S-CONC','nombre':'Servicio QA'}],
            'iniciativas':[{'id':'I-CONC','nombre':'Iniciativa QA','servicio_id':'S-CONC'}],
            'procedimientos':[{'id':'P-CONC','iniciativa_id':'I-CONC','modalidad':'compra_agil'}],
            'contratos':[{'id':'C-CONC','procedimiento_id':'P-CONC','moneda':'CLP','monto_original':1000,'inicio':'2026-01-01','termino':'2026-12-31'}],
            'eventos_financieros':[{'id':'F-CONC','contrato_id':'C-CONC','tipo':'factura','fecha':'2026-02-01','monto':1000,'moneda':'CLP'}],
        }
        cargar_cartera_ficticia(self.dsn, lote)
        barrera = Barrier(2)
        def pagar(sufijo):
            evento = {'id':'PG-CONC-'+sufijo,'contrato_id':'C-CONC','tipo':'pago','fecha':'2026-02-02',
                      'monto':700,'moneda':'CLP','origen_id':'F-CONC'}
            barrera.wait(timeout=10)
            try:
                registrar_evento_ficticio(self.dsn, evento)
                return ('aceptado', evento['id'])
            except ErrorModelo:
                return ('rechazado', evento['id'])
        with ThreadPoolExecutor(max_workers=2) as pool:
            resultados = list(pool.map(pagar, ['1','2']))
        self.assertCountEqual([r[0] for r in resultados], ['aceptado','rechazado'])
        pago = next(r[1] for r in resultados if r[0]=='aceptado')
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute("SELECT count(*),sum(monto) FROM cartera_eventos_financieros WHERE contrato_id='C-CONC' AND tipo='pago'").fetchone(), (1,700))
        registrar_evento_ficticio(self.dsn, {'id':'REV-CONC','contrato_id':'C-CONC','tipo':'reverso',
            'fecha':'2026-02-03','monto':200,'moneda':'CLP','origen_id':pago})
        registrar_evento_ficticio(self.dsn, {'id':'PG-CONC-3','contrato_id':'C-CONC','tipo':'pago',
            'fecha':'2026-02-04','monto':500,'moneda':'CLP','origen_id':'F-CONC'})
        with self.assertRaises(ErrorModelo):
            registrar_evento_ficticio(self.dsn, {'id':'PG-SIN-ORIGEN','contrato_id':'C-CONC','tipo':'pago',
                'fecha':'2026-02-04','monto':1,'moneda':'CLP'})

    def test_sql_directo_rechaza_excesos_y_edicion(self):
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('F-D','C1',NULL,'factura','2026-02-01',1000,'CLP',NULL,NULL)")
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('P-D','C1',NULL,'pago','2026-02-02',700,'CLP','F-D','factura')")
        self.assert_rechazado("INSERT INTO cartera_eventos_financieros VALUES ('P-EXCESO','C1',NULL,'pago','2026-02-03',301,'CLP','F-D','factura')")
        self.assert_rechazado("INSERT INTO cartera_eventos_financieros VALUES ('NC-EXCESO','C1',NULL,'nota_credito','2026-02-03',301,'CLP','F-D','factura')")
        self.assert_rechazado("INSERT INTO cartera_eventos_financieros VALUES ('REV-EXCESO','C1',NULL,'reverso','2026-02-03',701,'CLP','P-D','pago')")
        self.assert_rechazado("UPDATE cartera_eventos_financieros SET monto=1 WHERE id='F-D'")
        self.assert_rechazado("DELETE FROM cartera_eventos_financieros WHERE id='P-D'")
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('REV-D','C1',NULL,'reverso','2026-02-03',200,'CLP','P-D','pago')")
        self.db.execute("INSERT INTO cartera_eventos_financieros VALUES ('P-D2','C1',NULL,'pago','2026-02-04',500,'CLP','F-D','factura')")

    def test_sql_directo_concurrente_no_excede_saldo(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        from base_datos.postgresql.cartera_objetivo import cargar_cartera_ficticia
        lote = {
            'servicios':[{'id':'S-SQL','nombre':'Servicio QA'}],
            'iniciativas':[{'id':'I-SQL','nombre':'Iniciativa QA','servicio_id':'S-SQL'}],
            'procedimientos':[{'id':'P-SQL','iniciativa_id':'I-SQL','modalidad':'compra_agil'}],
            'contratos':[{'id':'C-SQL','procedimiento_id':'P-SQL','moneda':'CLP','monto_original':1000,'inicio':'2026-01-01','termino':'2026-12-31'}],
            'eventos_financieros':[{'id':'F-SQL','contrato_id':'C-SQL','tipo':'factura','fecha':'2026-02-01','monto':1000,'moneda':'CLP'}],
        }
        cargar_cartera_ficticia(self.dsn, lote)
        barrera = Barrier(2)
        def insertar(sufijo):
            barrera.wait(timeout=10)
            try:
                with self.psycopg.connect(self.dsn) as db:
                    db.execute("INSERT INTO cartera_eventos_financieros VALUES (%s,'C-SQL',NULL,'pago','2026-02-02',700,'CLP','F-SQL','factura')", ('PG-SQL-'+sufijo,))
                return 'aceptado'
            except self.psycopg.IntegrityError:
                return 'rechazado'
        with ThreadPoolExecutor(max_workers=2) as pool:
            resultados = list(pool.map(insertar, ['1','2']))
        self.assertCountEqual(resultados, ['aceptado','rechazado'])
        with self.psycopg.connect(self.dsn) as db:
            self.assertEqual(db.execute("SELECT count(*),sum(monto) FROM cartera_eventos_financieros WHERE contrato_id='C-SQL' AND tipo='pago'").fetchone(), (1,700))
