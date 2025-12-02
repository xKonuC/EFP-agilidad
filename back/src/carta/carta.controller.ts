import { Controller, Get, Query, Post, Body } from '@nestjs/common';
import { CartaService } from './carta.service';

@Controller('api')
export class CartaController {
  constructor(private readonly svc: CartaService) {}

  @Get('tipos-practica')
  getTiposPractica() {
    return this.svc.getTiposPractica();
  }

  @Get('centros')
  getCentros(@Query('q') q?: string) {
    return this.svc.getCentros(q);
  }

  @Get('estudiantes')
  getEstudiantes(@Query('q') q?: string) {
    return this.svc.getEstudiantes(q);
  }

  @Get('supervisores')
  getSupervisores(@Query('q') q?: string) {
    return this.svc.getSupervisores(q);
  }

  @Post('cartas')
  async crearCarta(@Body() dto: any) {
    try {
      const resultado = await this.svc.crearCarta(dto);
      return resultado;
    } catch (error) {
      return {
        success: false,
        message: 'Error al procesar la solicitud',
        error: error.message
      };
    }
  }
}
