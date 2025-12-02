import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const TIPOS_PRACTICA = [
  'práctica profesional I',
  'práctica profesional II',
  'Práctica profesional I',
  'Práctica profesional II',
  'practica profesional I',
  'practica profesional II',
  'Practica profesional I',
  'Practica profesional II',
  'PRÁCTICA PROFESIONAL I',
  'PRÁCTICA PROFESIONAL II',
  'PRACTICA PROFESIONAL I',
  'PRACTICA PROFESIONAL II',
] as const;

@Injectable()
export class CartaService {
  constructor(private prisma: PrismaService) {}

  // Catálogo para el front
  getTiposPractica() {
    return TIPOS_PRACTICA;
  }

  // ==== Búsquedas (with typed where) ====
  getCentros(q?: string) {
    const where = q
      ? {
          OR: [
            { nombre: { contains: q, mode: 'insensitive' as const } },
            { comuna: { contains: q, mode: 'insensitive' as const } },
            { region: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : undefined;

    return this.prisma.centroEducativo.findMany({
      where,
      orderBy: { nombre: 'asc' },
      take: 50,
    });
  }

  getEstudiantes(q?: string) {
    const where = q
      ? {
          OR: [
            { nombre: { contains: q, mode: 'insensitive' as const } },
            { rut: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : undefined;

    return this.prisma.estudiante.findMany({
      where,
      orderBy: { nombre: 'asc' },
      take: 50,
    });
  }

  getSupervisores(q?: string) {
    const where = q
      ? {
          OR: [
            { nombre: { contains: q, mode: 'insensitive' as const } },
            { rut: { contains: q, mode: 'insensitive' as const } },
            { correo: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : undefined;

    return this.prisma.colaborador.findMany({
      where,
      orderBy: { nombre: 'asc' },
      take: 50,
    });
  }

  // ==== Crear carta ====
  async crearCarta(dto: {
    tipoPractica: string;
    centroId: number;
    estudiantesIds: (string | number)[]; // acepta RUTs (string) o IDs numéricos
    supervisorId: number;
    periodoInicio: string; // yyyy-mm-dd
    periodoFin: string;    // yyyy-mm-dd
  }) {
    try {
      const normalizarTexto = (texto: string) => {
        return texto
          .toLowerCase()
          .trim()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/\s+/g, ' ');
      };

      const tipoPracticaNormalizado = normalizarTexto(dto.tipoPractica || '');
      const tiposValidosNormalizados = TIPOS_PRACTICA.map(tipo => normalizarTexto(tipo));
      
      const esValido = tiposValidosNormalizados.includes(tipoPracticaNormalizado);
      
      if (!esValido) {
        throw new Error(`Tipo de práctica no válido: "${dto.tipoPractica}". Tipos válidos: ${TIPOS_PRACTICA.slice(0, 4).join(', ')}`);
      }

      const fechaInicio = new Date(dto.periodoInicio);
      const fechaFin = new Date(dto.periodoFin);
      
      if (fechaInicio >= fechaFin) {
        throw new Error('La fecha de inicio debe ser anterior a la fecha de fin');
      }

      const count = await this.prisma.cartaSolicitud.count();
      const folio = `CARTA-${count + 1}`;

      
      const carta = await this.prisma.cartaSolicitud.create({
        data: {
          numero_folio: folio,
          fecha: new Date(),
          direccion_emisor: 'Departamento de Prácticas - UTA',
          url_archivo: null,
        },
      });

      const practicasCreadas: any[] = [];
      
      for (const estudianteId of dto.estudiantesIds) {
        let rutEstudiante: string;
        
        if (typeof estudianteId === 'string') {
          rutEstudiante = estudianteId;
        } else {
          const estudiante = await this.prisma.estudiante.findFirst({
            where: { rut: estudianteId.toString() }
          });
          if (!estudiante) {
            throw new Error(`Estudiante con ID ${estudianteId} no encontrado`);
          }
          rutEstudiante = estudiante.rut;
        }

        const estudianteExiste = await this.prisma.estudiante.findUnique({
          where: { rut: rutEstudiante }
        });
        
        if (!estudianteExiste) {
          throw new Error(`Estudiante con RUT ${rutEstudiante} no encontrado`);
        }

        
        const practica = await this.prisma.practica.create({
          data: {
            estado: 'EN_CURSO',
            fecha_inicio: fechaInicio,
            fecha_termino: fechaFin,
            tipo: dto.tipoPractica,
            estudianteRut: rutEstudiante,
            centroId: dto.centroId,
          },
        });

        await this.prisma.practicaColaborador.create({
          data: {
            practicaId: practica.id,
            colaboradorId: dto.supervisorId,
          },
        });

        practicasCreadas.push(practica);
      }

      return {
        success: true,
        message: `Carta ${folio} creada exitosamente`,
        data: {
          carta,
          practicas: practicasCreadas,
          folio,
        },
      };
      
    } catch (error) {
      return {
        success: false,
        message: error.message || 'Error interno al crear la carta',
        error: error.message,
      };
    }
  }
}
