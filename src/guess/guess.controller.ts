import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { GuessDto } from './dto/guess.dto';
import { GuessResult, GuessService } from './guess.service';

@Controller()
export class GuessController {
  constructor(private readonly guessService: GuessService) {}

  @Post('guess')
  @HttpCode(200)
  guess(@Body() dto: GuessDto): Promise<GuessResult> {
    return this.guessService.guess(dto);
  }
}
