import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { HintDto } from './dto/hint.dto';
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

  @Get('word')
  getRandomWord(@Query('category') category: string): Promise<{ word: string }> {
    return this.guessService.getRandomWord(category ?? 'soccer');
  }

  @Get('words/ranked')
  getRankedWords(
    @Query('secretWord') secretWord: string,
    @Query('category') category: string,
  ): Promise<{ word: string; rank: number }[]> {
    return this.guessService.getRankedWords(secretWord, category ?? 'soccer');
  }

  @Post('hint')
  @HttpCode(200)
  getHint(@Body() dto: HintDto): Promise<{ word: string; rank: number }> {
    return this.guessService.getHint(dto);
  }
}
