function logmsg(msg) {
    common.getLogger("checkbook_action.js").info(msg);
}
actions.checkbook_cn_action = function($,namespace,request,response){
    $.jdbcTemplate.update("call checkbook_create(2)")
    $.jdbcTemplate.update("call checkbook_create_two(4)")
}
actions.checkbook_hw_action = function($,namespace,request,response){
    $.jdbcTemplate.update("call checkbook_create(3)")
    $.jdbcTemplate.update("call checkbook_create_two(5)")
}
actions.checkbook_adjustment_hw_cation = function($,namespace,request,response){
    common.checkbook_adjustment($,3)
}
actions.checkbook_adjustment_cn_action = function($,namespace,request,response){
    common.checkbook_adjustment($,2)
}