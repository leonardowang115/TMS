/**
* 支架成本中心、预算号逻辑
* 描述: 1、不区分业务类型, 判断COPQ为是:成本中心-》S0928;预算号-》 国内支架: 账套_COPQ_项目号_F
                                                               国际支架：
                                                                拖车段: 账套_COPQ_项目号_F
                                                                海运段/铁路段/空运段: 账套_COPQ_项目号_F_Sea
                                                                海外段: 账套_COPQ_项目号_F
        2、如果COPQ为否,则需要根据业务类型判断: 1)售后业务-->成本中心-S0917 ;预算号: 账套_GCS(TRACKER)_W  
                                             2)调拨业务/委外加工-->成本中心-M0913 ;预算号: 账套_TWGM_B999_OH
                                             3)杂项业务:业务填写是什么就是什么      
                                             4)销售业务,增补业务，备货业务、退货业务-》成本中心-S0928 
                                                                                    预算号-》  国内支架: 账套_项目号_F
                                                                                              国际支架：
                                                                                               拖车段: 账套_项目号_F
                                                                                               海运段/铁路段/空运段: 账套_项目号_F_Sea
                                                                                               海外段: 账套_项目号_F   
        3、如果都不满足,默认成本中心                                                                                                                                            
* @param $ row:单个基础订单, dataList基础订单明细, defualtCent默认成本中心,checkList成本中心基础数据;allCtMap表示成本中心map
* 参数配置: TBU成本中心基础数据:COST_CENTER_TO_CC_TYPE
           BUSINESS_TYPE_TO_ERP_TYPE
           默认成本中心: DEFAULT_COST_CENTER
* @auth hss 20250305
*/
common.create_cost_center_or_budget=function($, row, dataList, checkList, allCtMap, bmMap, dtMap){
    logger.info("row==="+common.toJson(row))
   //判断预算号-明细上
   if(row.execute_bu=="TBU"){
        //COPQ有默认值,不可能为空:1代表是;0代表否
        if(row.is_cq_pq == "1"){
            var budgetNumber;
            //===判断成本中心是否为空，如果为空则取默认值
            if(common.isNullOrEmpty(row.cost_center)){  
                //效验固定S0928是否维护基础数据
                 common.center_base_check($, checkList, dtMap.get("COPQ"));
                   
                row.cost_center=dtMap.get("COPQ");//默认成本中心            
            }else{
              //成本中心效验
               common.center_base_check($, checkList, row.cost_center);
            }

            row.put("cost_center_attribute",allCtMap.get(row.cost_center));//成本中心属性
            //=======国内支架、国际支架: 账套_COPQ_项目号_F;注:海运段/铁路段/空运段,预算号需要加Sea
            dataList.forEach(function(obl){
                //预算号为空的情况
                if(common.isNullOrEmpty(obl.budget_number)){
                    //如果账套、项目号其中换一个为空,预算号也为空，不报错
                    var acSet =common.isNullOrEmptyNew(obl.ac_set)==true?obl.new_ac_set:obl.ac_set
                    if(!common.isNullOrEmpty(acSet) && !common.isNullOrEmpty(obl.project_code)){
                            obl.budget_number=acSet+"_COPQ_"+obl.project_code+bmMap.get(row.cost_center);
                            obl.cost_center=row.cost_center;
                            budgetNumber=acSet+"_COPQ_"+obl.project_code+bmMap.get(row.cost_center);
                    }
                } 
            })
            row.put("budget_number",budgetNumber);//头上预算号 
        }else{
            var budgetNumber;
            var adviceDate =$.queryService.select("tm_srm_shipping_advice").eq("id", row.shipping_advice_id).find();
            //COPQ为否的时候逻辑
            if(row.business_type=="售后业务"){
                if(common.isNullOrEmpty(row.cost_center)){ 
                    //效验固定S0917是否维护基础数据
                   common.center_base_check($, checkList, dtMap.get(row.business_type));           
                    row.cost_center= dtMap.get(row.business_type);//默认成本中心
                }else{
                    //成本中心效验
                    common.center_base_check($, checkList, row.cost_center);
                }
                row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性  
                 //=======预算号:账套_GCS(TRACKER)_W
                 dataList.forEach(function(obl){
                    //预算号为空的情况
                    if(common.isNullOrEmpty(obl.budget_number)){
                        //如果账套、项目号其中换一个为空,预算号也为空，不报错
                        var acSet =common.isNullOrEmptyNew(obl.ac_set)==true?obl.new_ac_set:obl.ac_set
                        if(!common.isNullOrEmpty(acSet)){
                                obl.budget_number=acSet+bmMap.get(row.business_type+row.cost_center);//获取配载默认预算号
                                obl.cost_center=row.cost_center;
                                budgetNumber=acSet+bmMap.get(row.business_type+row.cost_center);
                        }
                    } 
                })
                
            }else if((row.business_type.indexOf("调拨业务")>=0 && common.isNullOrEmpty(adviceDate.ori_shipping_advice_id)) || row.business_type=="委外加工"){
                if(common.isNullOrEmpty(row.cost_center)){ 
                    //效验固定S0917是否维护基础数据
                    common.center_base_check($, checkList, dtMap.get(row.business_type));
                                      
                    row.cost_center=dtMap.get(row.business_type);//默认成本中心
                }else{
                    //成本中心效验
                    common.center_base_check($, checkList, row.cost_center);
                 }
                row.put("cost_center_attribute",allCtMap.get(row.cost_center));//成本中心属性   
                //=======预算号:账套_TWGM_B999_OH
                dataList.forEach(function(obl){
                    //预算号为空的情况
                    if(common.isNullOrEmpty(obl.budget_number)){
                        //如果账套、项目号其中换一个为空,预算号也为空，不报错
                        var acSet =common.isNullOrEmptyNew(obl.ac_set)==true?obl.new_ac_set:obl.ac_set
                        if(!common.isNullOrEmpty(acSet)){
                                obl.budget_number=acSet+bmMap.get(row.business_type+row.cost_center)
                                obl.cost_center=row.cost_center;
                                budgetNumber=acSet+bmMap.get(row.business_type+row.cost_center)
                        }
                    } 
                })

            }else if(row.business_type.indexOf("杂项")>=0){
                 //成本中心效验
                  //common.center_base_check($, checkList, row.cost_center);
                // row.put("cost_center_attribute",allCtMap.get(row.cost_center))//成本中心属性

            }else if(row.business_type=="销售业务" || row.business_type=="增补业务" || row.business_type=="备货业务" || row.business_type=="退货业务" || (row.business_type.indexOf("调拨业务")>=0 && !common.isNullOrEmpty(adviceDate.ori_shipping_advice_id))){
              
                 if(common.isNullOrEmpty(row.cost_center)){
                     if(row.business_type.indexOf("调拨业务")>=0){
                         //效验固定S0928是否维护基础数据
                         common.center_base_check($, checkList, dtMap.get('销售业务'));

                         row.cost_center=dtMap.get('销售业务');//默认成本中心
                     }else{
                         //效验固定S0928是否维护基础数据
                         common.center_base_check($, checkList, dtMap.get(row.business_type));

                         row.cost_center=dtMap.get(row.business_type);//默认成本中心
                     }

                }else{
                  //成本中心效验
                   common.center_base_check($, checkList, row.cost_center);
                 }

                row.put("cost_center_attribute",allCtMap.get(row.cost_center));//成本中心属性
                //=======国内支架、国际支架: 账套_COPQ_项目号_F;注:海运段/铁路段/空运段,预算号需要加Sea
                dataList.forEach(function(obl){
                    //预算号为空的情况
                    if(common.isNullOrEmpty(obl.budget_number)){
                        //如果账套、项目号其中换一个为空,预算号也为空，不报错
                        var acSet =common.isNullOrEmptyNew(obl.ac_set)==true?obl.new_ac_set:obl.ac_set
                        if(!common.isNullOrEmpty(acSet) && !common.isNullOrEmpty(obl.project_code)){
                                obl.budget_number=acSet+"_"+obl.project_code+bmMap.get(row.cost_center);
                                obl.cost_center=row.cost_center;
                                budgetNumber=acSet+"_"+obl.project_code+bmMap.get(row.cost_center);
                        }
                    } 
                })
              //===结束
            }
            row.put("budget_number",budgetNumber);//头上预算号 
        }

    }
}


common.center_base_check=function($, checkList, costCenter){
        //判断基础数据是否存在
        var flag = false;
        for (var i = 0; i < checkList.length; i++) {
            if (costCenter ==checkList[i].sou1) {
                flag = true;
                break;
            }
        }
        //如果存在则
       if (!flag) {
          throw "成本中心["+ costCenter + "]参数配置基础数据未维护"
        }
} 