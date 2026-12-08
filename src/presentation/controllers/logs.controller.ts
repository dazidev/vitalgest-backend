import { readSearch } from "../../infrastructure/helpers/list-search";
import { Request, Response, NextFunction } from "express";
import { CustomError, FindLogsDto } from "../../application";
import { LogsService } from "../services/logs.service";

export class LogsController {
  constructor(public readonly logsService: LogsService) {}

  getLogs(req: Request, res: Response, next: NextFunction): void {
    const { limit, offset, entity, action, userId, userSearch, from, to } =
      req.query;

    const [error, findLogsDto] = FindLogsDto.validate({
      limit,
      offset,
      entity,
      action,
      userId,
      userSearch,
      from,
      to,
    });

    if (error) {
      next(CustomError.from(error));
      return;
    }

    this.logsService
      .findAll(req.user!, findLogsDto!, readSearch(req.query.search))
      .then((response) => res.json(response))
      .catch((error) => {
        if (typeof error === "string") {
          return next(CustomError.from(error));
        }

        return next(error);
      });
  }

  getFilters(req: Request, res: Response, next: NextFunction): void {
    try {
      const filters = this.logsService.getFilters(readSearch(req.query.search));

      res.json({
        success: true,
        data: filters,
      });
    } catch (error) {
      next(error);
    }
  }
}
