function logmsg(msg) {
    common.getLogger("**********kpi_result_mark_rated.js**********").info(msg);
}
/**
* kpi--》标记kpi已打分
*
* @param $
* @auth wy 20250715
*/
actions.kpi_result_mark_rated = function ($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;

    rows.forEach(function (row) {

        row.put("is_rated", true)

        //更新头表数据
        $.queryService.update("kpi_result", row, "is_rated");

    });

    response.code = 'refresh';
    response.message = '操作成功'
}
